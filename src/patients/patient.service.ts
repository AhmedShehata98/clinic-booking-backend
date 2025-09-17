import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Patient, User, Appointment, Doctor } from '../entities';
import { UpdatePatientDto } from './dto';
import { UserRole } from '../common/enums/user-role.enum';
import { AppointmentStatus } from '../common/enums/appointment-status.enum';

@Injectable()
export class PatientService {
  constructor(
    @InjectRepository(Patient)
    private patientRepository: Repository<Patient>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Appointment)
    private appointmentRepository: Repository<Appointment>,
    @InjectRepository(Doctor)
    private doctorRepository: Repository<Doctor>,
  ) {}

  async findAll(
    page: number = 1,
    limit: number = 10,
    search?: string,
  ) {
    const queryBuilder = this.patientRepository
      .createQueryBuilder('patient')
      .leftJoinAndSelect('patient.user', 'user')
      .leftJoinAndSelect('patient.appointments', 'appointments')
      .where('user.tenantId = :tenantId', { tenantId: this.getCurrentTenantId() })
      .andWhere('user.isActive = :isActive', { isActive: true });

    if (search) {
      queryBuilder.andWhere(
        '(user.firstName ILIKE :search OR user.lastName ILIKE :search OR user.email ILIKE :search OR patient.emergencyContact ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    const [patients, total] = await queryBuilder
      .orderBy('user.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      data: patients,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string): Promise<Patient> {
    const patient = await this.patientRepository.findOne({
      where: { id },
      relations: ['user', 'appointments', 'appointments.doctor', 'appointments.doctor.user'],
    });

    if (!patient) {
      throw new NotFoundException('Patient not found');
    }

    // Check tenant isolation
    if (patient.user.tenantId !== this.getCurrentTenantId()) {
      throw new NotFoundException('Patient not found');
    }

    return patient;
  }

  async findByUserId(userId: string): Promise<Patient> {
    const patient = await this.patientRepository.findOne({
      where: { userId },
      relations: ['user', 'appointments'],
    });

    if (!patient) {
      throw new NotFoundException('Patient profile not found');
    }

    return patient;
  }

  async update(
    id: string,
    updatePatientDto: UpdatePatientDto,
    currentUserId: string,
    currentUserRole: UserRole,
  ): Promise<Patient> {
    const patient = await this.findOne(id);

    // Check permissions
    if (!this.canModifyPatient(patient, currentUserId, currentUserRole)) {
      throw new ForbiddenException('You do not have permission to update this patient');
    }

    // Update patient-specific fields
    if (updatePatientDto.emergencyContact !== undefined) {
      patient.emergencyContactName = updatePatientDto.emergencyContact;
    }
    if (updatePatientDto.medicalHistory !== undefined) {
      patient.medicalHistory = updatePatientDto.medicalHistory;
    }
    if (updatePatientDto.allergies !== undefined) {
      patient.allergies = updatePatientDto.allergies;
    }
    if (updatePatientDto.medications !== undefined) {
      patient.medications = updatePatientDto.medications;
    }
    if (updatePatientDto.insuranceProvider !== undefined) {
      patient.insuranceProvider = updatePatientDto.insuranceProvider;
    }
    if (updatePatientDto.insurancePolicyNumber !== undefined) {
      patient.insurancePolicyNumber = updatePatientDto.insurancePolicyNumber;
    }

    // Update user fields if provided
    const userUpdateFields = [
      'firstName', 'lastName', 'phoneNumber', 'dateOfBirth',
      'gender', 'address', 'avatar'
    ];
    
    const userUpdates: any = {};
    userUpdateFields.forEach(field => {
      if (updatePatientDto[field] !== undefined) {
        userUpdates[field] = updatePatientDto[field];
      }
    });

    if (Object.keys(userUpdates).length > 0) {
      await this.userRepository.update(patient.userId, userUpdates);
    }

    const updatedPatient = await this.patientRepository.save(patient);
    return this.findOne(updatedPatient.id);
  }

  async getAppointments(
    patientId: string,
    currentUserId: string,
    currentUserRole: UserRole,
    page: number = 1,
    limit: number = 10,
    status?: AppointmentStatus,
  ) {
    const patient = await this.findOne(patientId);

    // Check permissions
    if (!this.canViewPatientAppointments(patient, currentUserId, currentUserRole)) {
      throw new ForbiddenException('You do not have permission to view these appointments');
    }

    const queryBuilder = this.appointmentRepository
      .createQueryBuilder('appointment')
      .leftJoinAndSelect('appointment.doctor', 'doctor')
      .leftJoinAndSelect('doctor.user', 'doctorUser')
      .leftJoinAndSelect('appointment.patient', 'patient')
      .where('appointment.patientId = :patientId', { patientId })
      .andWhere('doctorUser.tenantId = :tenantId', { tenantId: this.getCurrentTenantId() });

    if (status) {
      queryBuilder.andWhere('appointment.status = :status', { status });
    }

    const [appointments, total] = await queryBuilder
      .orderBy('appointment.appointmentDate', 'DESC')
      .addOrderBy('appointment.appointmentTime', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      data: appointments,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getStats(patientId?: string) {
    const queryBuilder = this.appointmentRepository
      .createQueryBuilder('appointment')
      .leftJoin('appointment.doctor', 'doctor')
      .leftJoin('doctor.user', 'doctorUser')
      .where('doctorUser.tenantId = :tenantId', { tenantId: this.getCurrentTenantId() });

    if (patientId) {
      queryBuilder.andWhere('appointment.patientId = :patientId', { patientId });
    }

    const [totalAppointments, completedAppointments, cancelledAppointments, upcomingAppointments] = await Promise.all([
      queryBuilder.getCount(),
      queryBuilder.clone().andWhere('appointment.status = :status', { status: AppointmentStatus.COMPLETED }).getCount(),
      queryBuilder.clone().andWhere('appointment.status = :status', { status: AppointmentStatus.CANCELLED }).getCount(),
      queryBuilder.clone().andWhere('appointment.status IN (:...statuses)', { 
        statuses: [AppointmentStatus.SCHEDULED, AppointmentStatus.CONFIRMED] 
      }).getCount(),
    ]);

    // Get most visited doctors (if patientId is provided)
    let mostVisitedDoctors = [];
    if (patientId) {
      mostVisitedDoctors = await this.appointmentRepository
        .createQueryBuilder('appointment')
        .select('doctor.id', 'doctorId')
        .addSelect('doctorUser.firstName', 'firstName')
        .addSelect('doctorUser.lastName', 'lastName')
        .addSelect('doctor.specialization', 'specialization')
        .addSelect('COUNT(appointment.id)', 'appointmentCount')
        .leftJoin('appointment.doctor', 'doctor')
        .leftJoin('doctor.user', 'doctorUser')
        .where('appointment.patientId = :patientId', { patientId })
        .andWhere('appointment.status = :status', { status: AppointmentStatus.COMPLETED })
        .andWhere('doctorUser.tenantId = :tenantId', { tenantId: this.getCurrentTenantId() })
        .groupBy('doctor.id')
        .addGroupBy('doctorUser.firstName')
        .addGroupBy('doctorUser.lastName')
        .addGroupBy('doctor.specialization')
        .orderBy('appointmentCount', 'DESC')
        .limit(5)
        .getRawMany();
    }

    return {
      totalAppointments,
      completedAppointments,
      cancelledAppointments,
      upcomingAppointments,
      mostVisitedDoctors,
    };
  }

  async deactivate(
    id: string,
    currentUserId: string,
    currentUserRole: UserRole,
  ): Promise<Patient> {
    const patient = await this.findOne(id);

    // Only admins can deactivate patients
    if (![UserRole.ADMIN, UserRole.SUPER_ADMIN].includes(currentUserRole)) {
      throw new ForbiddenException('You do not have permission to deactivate patients');
    }

    // Check for upcoming appointments
    const upcomingAppointments = await this.appointmentRepository.count({
      where: {
        patientId: id,
        status: AppointmentStatus.SCHEDULED,
      },
    });

    if (upcomingAppointments > 0) {
      throw new BadRequestException('Cannot deactivate patient with upcoming appointments');
    }

    await this.userRepository.update(patient.userId, { isActive: false });
    return this.findOne(id);
  }

  async activate(
    id: string,
    currentUserId: string,
    currentUserRole: UserRole,
  ): Promise<Patient> {
    const patient = await this.patientRepository.findOne({
      where: { id },
      relations: ['user'],
    });

    if (!patient) {
      throw new NotFoundException('Patient not found');
    }

    // Only admins can activate patients
    if (![UserRole.ADMIN, UserRole.SUPER_ADMIN].includes(currentUserRole)) {
      throw new ForbiddenException('You do not have permission to activate patients');
    }

    await this.userRepository.update(patient.userId, { isActive: true });
    return this.findOne(id);
  }

  private canModifyPatient(
    patient: Patient,
    currentUserId: string,
    currentUserRole: UserRole,
  ): boolean {
    // Admins can modify any patient
    if ([UserRole.ADMIN, UserRole.SUPER_ADMIN].includes(currentUserRole)) {
      return true;
    }

    // Patients can only modify their own profile
    if (currentUserRole === UserRole.PATIENT && patient.userId === currentUserId) {
      return true;
    }

    return false;
  }

  private canViewPatientAppointments(
    patient: Patient,
    currentUserId: string,
    currentUserRole: UserRole,
  ): boolean {
    // Admins can view any patient's appointments
    if ([UserRole.ADMIN, UserRole.SUPER_ADMIN].includes(currentUserRole)) {
      return true;
    }

    // Patients can view their own appointments
    if (currentUserRole === UserRole.PATIENT && patient.userId === currentUserId) {
      return true;
    }

    // Doctors can view appointments for their patients
    if (currentUserRole === UserRole.DOCTOR) {
      // This would require checking if the doctor has appointments with this patient
      // For now, we'll allow it and let the appointment service handle the filtering
      return true;
    }

    return false;
  }

  private getCurrentTenantId(): string {
    // This should be injected from the request context
    // For now, we'll use a placeholder
    return 'current-tenant-id';
  }
}
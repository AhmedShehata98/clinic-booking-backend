import { Injectable, NotFoundException, ConflictException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { Appointment, Doctor, Patient, Schedule, User } from '../entities';
import { TenantIsolationService } from '../common/services/tenant-isolation.service';
import { CreateAppointmentDto, UpdateAppointmentDto, RescheduleAppointmentDto } from './dto';
import { AppointmentStatus } from '../common/enums/appointment-status.enum';
import { UserRole } from '../common/enums/user-role.enum';

@Injectable()
export class AppointmentService {
  constructor(
    @InjectRepository(Appointment)
    private appointmentRepository: Repository<Appointment>,
    @InjectRepository(Doctor)
    private doctorRepository: Repository<Doctor>,
    @InjectRepository(Patient)
    private patientRepository: Repository<Patient>,
    @InjectRepository(Schedule)
    private scheduleRepository: Repository<Schedule>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    private tenantIsolationService: TenantIsolationService,
  ) {}

  async create(createAppointmentDto: CreateAppointmentDto, currentUserId: string, currentUserRole: UserRole): Promise<Appointment> {
    // Validate doctor exists and is available
    const doctor = await this.validateDoctor(createAppointmentDto.doctorId);
    
    // Validate patient exists (for admin/doctor creating appointments)
    let patientId = createAppointmentDto.patientId;
    if (currentUserRole === UserRole.PATIENT) {
      // Patients can only book for themselves
      const patient = await this.getPatientByUserId(currentUserId);
      patientId = patient.id;
    } else if (patientId) {
      await this.validatePatient(patientId);
    } else {
      throw new BadRequestException('Patient ID is required');
    }

    // Check doctor availability for the requested time
    await this.checkDoctorAvailability(createAppointmentDto.doctorId, createAppointmentDto.appointmentDate, createAppointmentDto.startTime);

    // Check for appointment conflicts
    await this.checkAppointmentConflicts(createAppointmentDto.doctorId, createAppointmentDto.appointmentDate, createAppointmentDto.startTime, doctor.consultationDuration);

    // Calculate end time
    const endTime = this.calculateEndTime(createAppointmentDto.startTime, doctor.consultationDuration);

    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.appointmentRepository);
    const appointment = tenantRepo.create({
      ...createAppointmentDto,
      patientId,
      endTime,
      status: AppointmentStatus.SCHEDULED,
      fee: doctor.consultationFee,
    });

    const savedAppointments = await tenantRepo.save(appointment);
    const savedAppointment = Array.isArray(savedAppointments) ? savedAppointments[0] : savedAppointments;

    return this.findOne(savedAppointment.id);
  }

  async findAll(page: number = 1, limit: number = 10, filters?: any): Promise<{ appointments: Appointment[]; total: number; pages: number }> {
    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.appointmentRepository);
    
    const whereCondition: any = {};
    
    if (filters?.status) {
      whereCondition.status = filters.status;
    }
    
    if (filters?.doctorId) {
      whereCondition.doctorId = filters.doctorId;
    }
    
    if (filters?.patientId) {
      whereCondition.patientId = filters.patientId;
    }
    
    if (filters?.startDate && filters?.endDate) {
      whereCondition.appointmentDate = Between(new Date(filters.startDate), new Date(filters.endDate));
    }

    const [appointments, total] = await tenantRepo.findAndCount({
      where: whereCondition,
      relations: ['doctor', 'doctor.user', 'patient', 'patient.user'],
      skip: (page - 1) * limit,
      take: limit,
      order: { appointmentDate: 'DESC', startTime: 'DESC' },
    });

    return {
      appointments,
      total,
      pages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string): Promise<Appointment> {
    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.appointmentRepository);
    
    const appointment = await tenantRepo.findOne({
      where: { id },
      relations: ['doctor', 'doctor.user', 'patient', 'patient.user'],
    });

    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }

    return appointment;
  }

  async findByUser(userId: string, userRole: UserRole, page: number = 1, limit: number = 10, status?: AppointmentStatus): Promise<{ appointments: Appointment[]; total: number; pages: number }> {
    let whereCondition: any = {};

    if (userRole === UserRole.DOCTOR) {
      const doctor = await this.getDoctorByUserId(userId);
      whereCondition.doctorId = doctor.id;
    } else if (userRole === UserRole.PATIENT) {
      const patient = await this.getPatientByUserId(userId);
      whereCondition.patientId = patient.id;
    } else {
      // Admin can see all appointments
      whereCondition = {};
    }

    if (status) {
      whereCondition.status = status;
    }

    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.appointmentRepository);
    const [appointments, total] = await tenantRepo.findAndCount({
      where: whereCondition,
      relations: ['doctor', 'doctor.user', 'patient', 'patient.user'],
      skip: (page - 1) * limit,
      take: limit,
      order: { appointmentDate: 'DESC', startTime: 'DESC' },
    });

    return {
      appointments,
      total,
      pages: Math.ceil(total / limit),
    };
  }

  async update(id: string, updateAppointmentDto: UpdateAppointmentDto, currentUserId: string, currentUserRole: UserRole): Promise<Appointment> {
    const appointment = await this.findOne(id);
    
    // Check permissions
    if (!this.canUpdateAppointment(currentUserId, currentUserRole, appointment)) {
      throw new ForbiddenException('You do not have permission to update this appointment');
    }

    // Prevent updating completed or cancelled appointments
    if (appointment.status === AppointmentStatus.COMPLETED || appointment.status === AppointmentStatus.CANCELLED) {
      throw new BadRequestException('Cannot update completed or cancelled appointments');
    }

    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.appointmentRepository);
    await tenantRepo.update(id, updateAppointmentDto);
    
    return this.findOne(id);
  }

  async reschedule(id: string, rescheduleDto: RescheduleAppointmentDto, currentUserId: string, currentUserRole: UserRole): Promise<Appointment> {
    const appointment = await this.findOne(id);
    
    // Check permissions
    if (!this.canUpdateAppointment(currentUserId, currentUserRole, appointment)) {
      throw new ForbiddenException('You do not have permission to reschedule this appointment');
    }

    // Prevent rescheduling completed or cancelled appointments
    if (appointment.status === AppointmentStatus.COMPLETED || appointment.status === AppointmentStatus.CANCELLED) {
      throw new BadRequestException('Cannot reschedule completed or cancelled appointments');
    }

    // Check doctor availability for new time
    await this.checkDoctorAvailability(appointment.doctorId, rescheduleDto.appointmentDate, rescheduleDto.startTime);

    // Check for appointment conflicts (excluding current appointment)
    await this.checkAppointmentConflicts(appointment.doctorId, rescheduleDto.appointmentDate, rescheduleDto.startTime, appointment.doctor.consultationDuration, id);

    // Calculate new end time
    const endTime = this.calculateEndTime(rescheduleDto.startTime, appointment.doctor.consultationDuration);

    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.appointmentRepository);
    await tenantRepo.update(id, {
      appointmentDate: rescheduleDto.appointmentDate,
      startTime: rescheduleDto.startTime,
      endTime,
      notes: rescheduleDto.notes || appointment.notes,
    });
    
    return this.findOne(id);
  }

  async cancel(id: string, reason: string, currentUserId: string, currentUserRole: UserRole): Promise<Appointment> {
    const appointment = await this.findOne(id);
    
    // Check permissions
    if (!this.canUpdateAppointment(currentUserId, currentUserRole, appointment)) {
      throw new ForbiddenException('You do not have permission to cancel this appointment');
    }

    // Prevent cancelling already completed or cancelled appointments
    if (appointment.status === AppointmentStatus.COMPLETED || appointment.status === AppointmentStatus.CANCELLED) {
      throw new BadRequestException('Cannot cancel completed or cancelled appointments');
    }

    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.appointmentRepository);
    await tenantRepo.update(id, {
      status: AppointmentStatus.CANCELLED,
      notes: reason,
    });
    
    return this.findOne(id);
  }

  async complete(id: string, notes: string, currentUserId: string, currentUserRole: UserRole): Promise<Appointment> {
    const appointment = await this.findOne(id);
    
    // Only doctors can complete appointments
    if (currentUserRole !== UserRole.DOCTOR && currentUserRole !== UserRole.ADMIN && currentUserRole !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only doctors can complete appointments');
    }

    // Doctors can only complete their own appointments
    if (currentUserRole === UserRole.DOCTOR) {
      const doctor = await this.getDoctorByUserId(currentUserId);
      if (appointment.doctorId !== doctor.id) {
        throw new ForbiddenException('You can only complete your own appointments');
      }
    }

    // Prevent completing already completed or cancelled appointments
    if (appointment.status === AppointmentStatus.COMPLETED || appointment.status === AppointmentStatus.CANCELLED) {
      throw new BadRequestException('Cannot complete already completed or cancelled appointments');
    }

    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.appointmentRepository);
    await tenantRepo.update(id, {
      status: AppointmentStatus.COMPLETED,
      notes,
    });
    
    return this.findOne(id);
  }

  async getAvailableSlots(doctorId: string, date: string): Promise<string[]> {
    const doctor = await this.validateDoctor(doctorId);
    
    // Get doctor's schedule for the date
    const tenantScheduleRepo = this.tenantIsolationService.createTenantRepository(this.scheduleRepository);
    const schedule = await tenantScheduleRepo.findOne({
      where: { doctorId, date: new Date(date), isAvailableForBooking: true },
    });

    if (!schedule) {
      return [];
    }

    // Generate time slots based on consultation duration
    const slots = this.generateTimeSlots(schedule.startTime, schedule.endTime, doctor.consultationDuration);
    
    // Get existing appointments for the date
    const tenantAppointmentRepo = this.tenantIsolationService.createTenantRepository(this.appointmentRepository);
    const existingAppointments = await tenantAppointmentRepo.find({
      where: {
        doctorId,
        appointmentDate: new Date(date),
        status: AppointmentStatus.SCHEDULED,
      },
    });

    // Filter out booked slots
    const bookedSlots = existingAppointments.map(apt => apt.startTime);
    return slots.filter(slot => !bookedSlots.includes(slot));
  }

  async getStats(doctorId?: string, patientId?: string): Promise<any> {
    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.appointmentRepository);
    
    const whereCondition: any = {};
    if (doctorId) whereCondition.doctorId = doctorId;
    if (patientId) whereCondition.patientId = patientId;

    const today = new Date();
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);

    const [total, scheduled, completed, cancelled, monthly] = await Promise.all([
      tenantRepo.count({ where: whereCondition }),
      tenantRepo.count({ where: { ...whereCondition, status: AppointmentStatus.SCHEDULED } }),
      tenantRepo.count({ where: { ...whereCondition, status: AppointmentStatus.COMPLETED } }),
      tenantRepo.count({ where: { ...whereCondition, status: AppointmentStatus.CANCELLED } }),
      tenantRepo.count({
        where: {
          ...whereCondition,
          appointmentDate: Between(startOfMonth, endOfMonth),
        },
      }),
    ]);

    return {
      total,
      scheduled,
      completed,
      cancelled,
      monthly,
      completionRate: total > 0 ? (completed / total) * 100 : 0,
      cancellationRate: total > 0 ? (cancelled / total) * 100 : 0,
    };
  }

  private async validateDoctor(doctorId: string): Promise<Doctor> {
    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.doctorRepository);
    const doctor = await tenantRepo.findOne({
      where: { id: doctorId, isAvailableForBooking: true },
      relations: ['user'],
    });

    if (!doctor) {
      throw new NotFoundException('Doctor not found or not available');
    }

    return doctor;
  }

  private async validatePatient(patientId: string): Promise<Patient> {
    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.patientRepository);
    const patient = await tenantRepo.findOne({
      where: { id: patientId },
      relations: ['user'],
    });

    if (!patient) {
      throw new NotFoundException('Patient not found');
    }

    return patient;
  }

  private async getDoctorByUserId(userId: string): Promise<Doctor> {
    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.doctorRepository);
    const doctor = await tenantRepo.findOne({ where: { userId } });
    
    if (!doctor) {
      throw new NotFoundException('Doctor profile not found');
    }
    
    return doctor;
  }

  private async getPatientByUserId(userId: string): Promise<Patient> {
    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.patientRepository);
    const patient = await tenantRepo.findOne({ where: { userId } });
    
    if (!patient) {
      throw new NotFoundException('Patient profile not found');
    }
    
    return patient;
  }

  private async checkDoctorAvailability(doctorId: string, date: Date, time: string): Promise<void> {
    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.scheduleRepository);
    const schedule = await tenantRepo.findOne({
      where: {
        doctorId,
        date,
        isAvailableForBooking: true,
      },
    });

    if (!schedule) {
      throw new BadRequestException('Doctor is not available on this date');
    }

    if (time < schedule.startTime || time >= schedule.endTime) {
      throw new BadRequestException('Requested time is outside doctor\'s available hours');
    }
  }

  private async checkAppointmentConflicts(doctorId: string, date: Date, time: string, duration: number, excludeAppointmentId?: string): Promise<void> {
    const endTime = this.calculateEndTime(time, duration);
    
    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.appointmentRepository);
    const whereCondition: any = {
      doctorId,
      appointmentDate: date,
      status: AppointmentStatus.SCHEDULED,
    };

    if (excludeAppointmentId) {
      whereCondition.id = { $ne: excludeAppointmentId };
    }

    const conflictingAppointments = await tenantRepo.find({
      where: whereCondition,
    });

    const hasConflict = conflictingAppointments.some(appointment => {
      return (
        (time >= appointment.startTime && time < appointment.endTime) ||
        (endTime > appointment.startTime && endTime <= appointment.endTime) ||
        (time <= appointment.startTime && endTime >= appointment.endTime)
      );
    });

    if (hasConflict) {
      throw new ConflictException('Appointment time conflicts with existing appointment');
    }
  }

  private calculateEndTime(startTime: string, duration: number): string {
    const [hours, minutes] = startTime.split(':').map(Number);
    const startDate = new Date();
    startDate.setHours(hours, minutes, 0, 0);
    
    const endDate = new Date(startDate.getTime() + duration * 60000);
    return `${endDate.getHours().toString().padStart(2, '0')}:${endDate.getMinutes().toString().padStart(2, '0')}`;
  }

  private generateTimeSlots(startTime: string, endTime: string, duration: number): string[] {
    const slots: string[] = [];
    const [startHours, startMinutes] = startTime.split(':').map(Number);
    const [endHours, endMinutes] = endTime.split(':').map(Number);
    
    const start = new Date();
    start.setHours(startHours, startMinutes, 0, 0);
    
    const end = new Date();
    end.setHours(endHours, endMinutes, 0, 0);
    
    const current = new Date(start);
    
    while (current < end) {
      const timeString = `${current.getHours().toString().padStart(2, '0')}:${current.getMinutes().toString().padStart(2, '0')}`;
      slots.push(timeString);
      current.setMinutes(current.getMinutes() + duration);
    }
    
    return slots;
  }

  private canUpdateAppointment(currentUserId: string, currentUserRole: UserRole, appointment: Appointment): boolean {
    // Admins can update any appointment
    if (currentUserRole === UserRole.ADMIN || currentUserRole === UserRole.SUPER_ADMIN) {
      return true;
    }

    // Doctors can update their own appointments
    if (currentUserRole === UserRole.DOCTOR && appointment.doctor.userId === currentUserId) {
      return true;
    }

    // Patients can update their own appointments
    if (currentUserRole === UserRole.PATIENT && appointment.patient.userId === currentUserId) {
      return true;
    }

    return false;
  }
}
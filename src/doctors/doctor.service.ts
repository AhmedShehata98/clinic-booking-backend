import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, Not } from 'typeorm';
import { Doctor, User, Appointment, Schedule } from '../entities';
import { TenantIsolationService } from '../common/services/tenant-isolation.service';
import { UpdateDoctorDto, DoctorAvailabilityDto, DoctorScheduleDto } from './dto';
import { UserRole } from '../common/enums/user-role.enum';
import { AppointmentStatus } from '../common/enums/appointment-status.enum';

@Injectable()
export class DoctorService {
  constructor(
    @InjectRepository(Doctor)
    private doctorRepository: Repository<Doctor>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Appointment)
    private appointmentRepository: Repository<Appointment>,
    @InjectRepository(Schedule)
    private scheduleRepository: Repository<Schedule>,
    private tenantIsolationService: TenantIsolationService,
  ) {}

  async findAll(page: number = 1, limit: number = 10, specialization?: string): Promise<{ doctors: Doctor[]; total: number; pages: number }> {
    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.doctorRepository);
    
    const whereCondition: any = { isAvailableForBooking: true };
    if (specialization) {
      whereCondition.specialization = specialization;
    }

    const [doctors, total] = await tenantRepo.findAndCount({
      where: whereCondition,
      relations: ['user', 'schedules'],
      skip: (page - 1) * limit,
      take: limit,
      order: { createdAt: 'DESC' },
    });

    return {
      doctors,
      total,
      pages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string): Promise<Doctor> {
    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.doctorRepository);
    
    const doctor = await tenantRepo.findOne({
      where: { id },
      relations: ['user', 'schedules', 'appointments'],
    });

    if (!doctor) {
      throw new NotFoundException('Doctor not found');
    }

    return doctor;
  }

  async findByUserId(userId: string): Promise<Doctor> {
    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.doctorRepository);
    
    const doctor = await tenantRepo.findOne({
      where: { userId },
      relations: ['user', 'schedules'],
    });

    if (!doctor) {
      throw new NotFoundException('Doctor profile not found');
    }

    return doctor;
  }

  async update(id: string, updateDoctorDto: UpdateDoctorDto, currentUserId: string, currentUserRole: UserRole): Promise<Doctor> {
    const doctor = await this.findOne(id);
    
    // Check permissions
    if (!this.canUpdateDoctor(currentUserId, currentUserRole, doctor)) {
      throw new ForbiddenException('You do not have permission to update this doctor profile');
    }

    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.doctorRepository);
    await tenantRepo.update(id, updateDoctorDto);
    
    return this.findOne(id);
  }

  async updateProfile(userId: string, updateDoctorDto: UpdateDoctorDto, currentUserId: string): Promise<Doctor> {
    // Doctors can only update their own profile
    if (userId !== currentUserId) {
      throw new ForbiddenException('You can only update your own doctor profile');
    }

    const doctor = await this.findByUserId(userId);
    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.doctorRepository);
    
    await tenantRepo.update(doctor.id, updateDoctorDto);
    
    return this.findOne(doctor.id);
  }

  async setAvailability(id: string, availabilityDto: DoctorAvailabilityDto, currentUserId: string, currentUserRole: UserRole): Promise<Doctor> {
    const doctor = await this.findOne(id);
    
    // Check permissions
    if (!this.canUpdateDoctor(currentUserId, currentUserRole, doctor)) {
      throw new ForbiddenException('You do not have permission to update this doctor availability');
    }

    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.doctorRepository);
    await tenantRepo.update(id, { isAvailable: availabilityDto.isAvailable });
    
    return this.findOne(id);
  }

  async getSchedule(doctorId: string, startDate?: string, endDate?: string): Promise<Schedule[]> {
    const doctor = await this.findOne(doctorId);
    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.scheduleRepository);
    
    const whereCondition: any = { doctorId };
    
    if (startDate && endDate) {
      whereCondition.date = {
        $gte: new Date(startDate),
        $lte: new Date(endDate),
      };
    }

    return tenantRepo.find({
      where: whereCondition,
      order: { date: 'ASC', startTime: 'ASC' },
    });
  }

  async createSchedule(doctorId: string, scheduleDto: DoctorScheduleDto, currentUserId: string, currentUserRole: UserRole): Promise<Schedule> {
    const doctor = await this.findOne(doctorId);
    
    // Check permissions
    if (!this.canUpdateDoctor(currentUserId, currentUserRole, doctor)) {
      throw new ForbiddenException('You do not have permission to create schedule for this doctor');
    }

    // Validate schedule times
    if (scheduleDto.startTime >= scheduleDto.endTime) {
      throw new BadRequestException('Start time must be before end time');
    }

    // Check for overlapping schedules
    const existingSchedule = await this.checkScheduleConflict(doctorId, scheduleDto.date, scheduleDto.startTime, scheduleDto.endTime);
    if (existingSchedule) {
      throw new BadRequestException('Schedule conflicts with existing schedule');
    }

    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.scheduleRepository);
    const schedule = tenantRepo.create({
      doctorId,
      ...scheduleDto,
    });

    const savedSchedule = await tenantRepo.save(schedule);
    return Array.isArray(savedSchedule) ? savedSchedule[0] : savedSchedule;
  }

  async updateSchedule(scheduleId: string, scheduleDto: Partial<DoctorScheduleDto>, currentUserId: string, currentUserRole: UserRole): Promise<Schedule> {
    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.scheduleRepository);
    const schedule = await tenantRepo.findOne({ where: { id: scheduleId }, relations: ['doctor'] });
    
    if (!schedule) {
      throw new NotFoundException('Schedule not found');
    }

    // Check permissions
    if (!this.canUpdateDoctor(currentUserId, currentUserRole, schedule.doctor)) {
      throw new ForbiddenException('You do not have permission to update this schedule');
    }

    // Validate schedule times if provided
    const startTime = scheduleDto.startTime || schedule.startTime;
    const endTime = scheduleDto.endTime || schedule.endTime;
    
    if (startTime >= endTime) {
      throw new BadRequestException('Start time must be before end time');
    }

    // Check for overlapping schedules (excluding current schedule)
    const date = scheduleDto.date || schedule.date;
    const existingSchedule = await this.checkScheduleConflict(schedule.doctorId, date, startTime, endTime, scheduleId);
    if (existingSchedule) {
      throw new BadRequestException('Schedule conflicts with existing schedule');
    }

    await tenantRepo.update(scheduleId, scheduleDto);
    const updatedSchedule = await tenantRepo.findOne({ where: { id: scheduleId } });
    if (!updatedSchedule) {
      throw new NotFoundException('Schedule not found after update');
    }
    return updatedSchedule;
  }

  async deleteSchedule(scheduleId: string, currentUserId: string, currentUserRole: UserRole): Promise<void> {
    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.scheduleRepository);
    const schedule = await tenantRepo.findOne({ where: { id: scheduleId }, relations: ['doctor'] });
    
    if (!schedule) {
      throw new NotFoundException('Schedule not found');
    }

    // Check permissions
    if (!this.canUpdateDoctor(currentUserId, currentUserRole, schedule.doctor)) {
      throw new ForbiddenException('You do not have permission to delete this schedule');
    }

    // Check if there are any appointments for this schedule
    const tenantAppointmentRepo = this.tenantIsolationService.createTenantRepository(this.appointmentRepository);
    const appointments = await tenantAppointmentRepo.find({
      where: {
        doctorId: schedule.doctorId,
        appointmentDate: schedule.date,
        status: AppointmentStatus.SCHEDULED,
      },
    });

    if (appointments.length > 0) {
      throw new BadRequestException('Cannot delete schedule with existing appointments');
    }

    await tenantRepo.delete(scheduleId);
  }

  async getAppointments(doctorId: string, page: number = 1, limit: number = 10, status?: AppointmentStatus): Promise<{ appointments: Appointment[]; total: number; pages: number }> {
    const doctor = await this.findOne(doctorId);
    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.appointmentRepository);
    
    const whereCondition: any = { doctorId };
    if (status) {
      whereCondition.status = status;
    }

    const [appointments, total] = await tenantRepo.findAndCount({
      where: whereCondition,
      relations: ['patient', 'patient.user'],
      skip: (page - 1) * limit,
      take: limit,
      order: { appointmentDate: 'DESC' },
    });

    return {
      appointments,
      total,
      pages: Math.ceil(total / limit),
    };
  }

  async getStats(doctorId: string): Promise<any> {
    const doctor = await this.findOne(doctorId);
    const tenantAppointmentRepo = this.tenantIsolationService.createTenantRepository(this.appointmentRepository);
    
    const today = new Date();
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);

    const [totalAppointments, completedAppointments, cancelledAppointments, monthlyAppointments] = await Promise.all([
      tenantAppointmentRepo.count({ where: { doctorId } }),
      tenantAppointmentRepo.count({ where: { doctorId, status: AppointmentStatus.COMPLETED } }),
      tenantAppointmentRepo.count({ where: { doctorId, status: AppointmentStatus.CANCELLED } }),
      tenantAppointmentRepo.count({
        where: {
          doctorId,
          appointmentDate: Between(startOfMonth, endOfMonth),
        },
      }),
    ]);

    return {
      totalAppointments,
      completedAppointments,
      cancelledAppointments,
      monthlyAppointments,
      completionRate: totalAppointments > 0 ? (completedAppointments / totalAppointments) * 100 : 0,
      cancellationRate: totalAppointments > 0 ? (cancelledAppointments / totalAppointments) * 100 : 0,
    };
  }

  async getSpecializations(): Promise<string[]> {
    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.doctorRepository);
    
    const doctors = await tenantRepo.find({
      select: ['specialization'],
      where: { isAvailableForBooking: true },
    });

    const specializations = [...new Set(doctors.map(doctor => doctor.specialization).filter(Boolean))];
    return specializations;
  }

  private async checkScheduleConflict(doctorId: string, date: Date, startTime: string, endTime: string, excludeScheduleId?: string): Promise<Schedule | null> {
    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.scheduleRepository);
    
    const whereCondition: any = {
      doctorId,
      date,
      $or: [
        {
          startTime: { $lt: endTime },
          endTime: { $gt: startTime },
        },
      ],
    };

    if (excludeScheduleId) {
      whereCondition.id = Not(excludeScheduleId);
    }

    return tenantRepo.findOne({ where: whereCondition });
  }

  private canUpdateDoctor(currentUserId: string, currentUserRole: UserRole, doctor: Doctor): boolean {
    // Doctors can update their own profile
    if (currentUserId === doctor.userId) {
      return true;
    }

    // Admins can update any doctor
    if (currentUserRole === UserRole.ADMIN || currentUserRole === UserRole.SUPER_ADMIN) {
      return true;
    }

    return false;
  }
}
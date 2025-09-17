import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import {
  Tenant,
  User,
  Doctor,
  Patient,
  Appointment,
  Schedule,
} from '../entities';
import { UserRole } from '../common/enums/user-role.enum';
import { AppointmentStatus } from '../common/enums/appointment-status.enum';
import { Gender } from '../common/enums/gender.enum';
import { CreateTenantDto } from '../tenants/dto';
import { CreateUserDto } from '../users/dto';

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(Tenant)
    private tenantRepository: Repository<Tenant>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Doctor)
    private doctorRepository: Repository<Doctor>,
    @InjectRepository(Patient)
    private patientRepository: Repository<Patient>,
    @InjectRepository(Appointment)
    private appointmentRepository: Repository<Appointment>,
    @InjectRepository(Schedule)
    private scheduleRepository: Repository<Schedule>,
  ) {}

  async getDashboardStats(currentUserRole: UserRole, tenantId?: string) {
    // Super admin can see global stats, regular admin sees tenant-specific stats
    const isGlobalView = currentUserRole === UserRole.SUPER_ADMIN && !tenantId;
    
    const whereCondition = isGlobalView ? {} : { tenantId: tenantId || this.getCurrentTenantId() };

    // Get basic counts
    const [totalUsers, totalDoctors, totalPatients] = await Promise.all([
      this.userRepository.count({ where: { ...whereCondition, isActive: true } }),
      this.doctorRepository
        .createQueryBuilder('doctor')
        .leftJoin('doctor.user', 'user')
        .where(isGlobalView ? 'user.isActive = :isActive' : 'user.tenantId = :tenantId AND user.isActive = :isActive', 
               { tenantId: tenantId || this.getCurrentTenantId(), isActive: true })
        .getCount(),
      this.patientRepository
        .createQueryBuilder('patient')
        .leftJoin('patient.user', 'user')
        .where(isGlobalView ? 'user.isActive = :isActive' : 'user.tenantId = :tenantId AND user.isActive = :isActive', 
               { tenantId: tenantId || this.getCurrentTenantId(), isActive: true })
        .getCount(),
    ]);

    // Get appointment stats
    const appointmentQuery = this.appointmentRepository
      .createQueryBuilder('appointment')
      .leftJoin('appointment.doctor', 'doctor')
      .leftJoin('doctor.user', 'doctorUser');

    if (!isGlobalView) {
      appointmentQuery.where('doctorUser.tenantId = :tenantId', { tenantId: tenantId || this.getCurrentTenantId() });
    }

    const [totalAppointments, todayAppointments, upcomingAppointments, completedAppointments] = await Promise.all([
      appointmentQuery.getCount(),
      appointmentQuery.clone().andWhere('DATE(appointment.appointmentDate) = CURRENT_DATE').getCount(),
      appointmentQuery.clone().andWhere('appointment.status IN (:...statuses)', { 
        statuses: [AppointmentStatus.SCHEDULED, AppointmentStatus.CONFIRMED] 
      }).getCount(),
      appointmentQuery.clone().andWhere('appointment.status = :status', { status: AppointmentStatus.COMPLETED }).getCount(),
    ]);

    // Get revenue stats (if applicable)
    const revenueStats = await this.getRevenueStats(isGlobalView, tenantId);

    // Get recent activity
    const recentActivity = await this.getRecentActivity(isGlobalView, tenantId);

    // Get top performing doctors
    const topDoctors = await this.getTopDoctors(isGlobalView, tenantId);

    return {
      overview: {
        totalUsers,
        totalDoctors,
        totalPatients,
        totalAppointments,
        todayAppointments,
        upcomingAppointments,
        completedAppointments,
      },
      revenue: revenueStats,
      recentActivity,
      topDoctors,
    };
  }

  async getSystemHealth() {
    // Database connection check
    const dbHealth = await this.checkDatabaseHealth();
    
    // Get system metrics
    const metrics = await this.getSystemMetrics();
    
    return {
      status: dbHealth ? 'healthy' : 'unhealthy',
      database: dbHealth,
      metrics,
      timestamp: new Date(),
    };
  }

  async getUserManagement(
    currentUserRole: UserRole,
    page: number = 1,
    limit: number = 10,
    role?: UserRole,
    search?: string,
    tenantId?: string,
  ) {
    const isGlobalView = currentUserRole === UserRole.SUPER_ADMIN;
    
    const queryBuilder = this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.tenant', 'tenant')
      .leftJoinAndSelect('user.doctor', 'doctor')
      .leftJoinAndSelect('user.patient', 'patient');

    if (!isGlobalView) {
      queryBuilder.where('user.tenantId = :tenantId', { tenantId: tenantId || this.getCurrentTenantId() });
    }

    if (role) {
      queryBuilder.andWhere('user.role = :role', { role });
    }

    if (search) {
      queryBuilder.andWhere(
        '(user.firstName ILIKE :search OR user.lastName ILIKE :search OR user.email ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    const [users, total] = await queryBuilder
      .orderBy('user.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      data: users,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getTenantManagement(
    currentUserRole: UserRole,
    page: number = 1,
    limit: number = 10,
    search?: string,
  ) {
    if (currentUserRole !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only super admins can manage tenants');
    }

    const queryBuilder = this.tenantRepository
      .createQueryBuilder('tenant')
      .leftJoinAndSelect('tenant.users', 'users')
      .loadRelationCountAndMap('tenant.userCount', 'tenant.users');

    if (search) {
      queryBuilder.where(
        '(tenant.name ILIKE :search OR tenant.subdomain ILIKE :search OR tenant.contactEmail ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    const [tenants, total] = await queryBuilder
      .orderBy('tenant.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      data: tenants,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getAppointmentManagement(
    currentUserRole: UserRole,
    page: number = 1,
    limit: number = 10,
    status?: AppointmentStatus,
    doctorId?: string,
    patientId?: string,
    startDate?: string,
    endDate?: string,
    tenantId?: string,
  ) {
    const isGlobalView = currentUserRole === UserRole.SUPER_ADMIN;
    
    const queryBuilder = this.appointmentRepository
      .createQueryBuilder('appointment')
      .leftJoinAndSelect('appointment.doctor', 'doctor')
      .leftJoinAndSelect('doctor.user', 'doctorUser')
      .leftJoinAndSelect('appointment.patient', 'patient')
      .leftJoinAndSelect('patient.user', 'patientUser');

    if (!isGlobalView) {
      queryBuilder.where('doctorUser.tenantId = :tenantId', { tenantId: tenantId || this.getCurrentTenantId() });
    }

    if (status) {
      queryBuilder.andWhere('appointment.status = :status', { status });
    }

    if (doctorId) {
      queryBuilder.andWhere('appointment.doctorId = :doctorId', { doctorId });
    }

    if (patientId) {
      queryBuilder.andWhere('appointment.patientId = :patientId', { patientId });
    }

    if (startDate) {
      queryBuilder.andWhere('appointment.appointmentDate >= :startDate', { startDate });
    }

    if (endDate) {
      queryBuilder.andWhere('appointment.appointmentDate <= :endDate', { endDate });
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

  async getAnalytics(
    currentUserRole: UserRole,
    startDate?: string,
    endDate?: string,
    tenantId?: string,
  ) {
    const isGlobalView = currentUserRole === UserRole.SUPER_ADMIN;
    const dateRange = this.getDateRange(startDate, endDate);

    // Appointment trends
    const appointmentTrends = await this.getAppointmentTrends(dateRange, isGlobalView, tenantId);
    
    // User growth
    const userGrowth = await this.getUserGrowth(dateRange, isGlobalView, tenantId);
    
    // Revenue trends
    const revenueTrends = await this.getRevenueTrends(dateRange, isGlobalView, tenantId);
    
    // Popular time slots
    const popularTimeSlots = await this.getPopularTimeSlots(dateRange, isGlobalView, tenantId);
    
    // Doctor performance
    const doctorPerformance = await this.getDoctorPerformance(dateRange, isGlobalView, tenantId);

    return {
      appointmentTrends,
      userGrowth,
      revenueTrends,
      popularTimeSlots,
      doctorPerformance,
      dateRange,
    };
  }

  async createTenant(
    createTenantDto: CreateTenantDto,
    currentUserRole: UserRole,
  ): Promise<Tenant> {
    if (currentUserRole !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only super admins can create tenants');
    }

    // Check if subdomain already exists
    const existingTenant = await this.tenantRepository.findOne({
      where: { subdomain: createTenantDto.subdomain },
    });

    if (existingTenant) {
      throw new BadRequestException('Subdomain already exists');
    }

    const tenant = this.tenantRepository.create(createTenantDto);
    return this.tenantRepository.save(tenant);
  }

  async createUser(
    createUserDto: CreateUserDto,
    tenantId: string,
    currentUserRole: UserRole,
  ): Promise<User> {
    if (![UserRole.ADMIN, UserRole.SUPER_ADMIN].includes(currentUserRole)) {
      throw new ForbiddenException('Only admins can create users');
    }

    // Check if email already exists in the tenant
    const existingUser = await this.userRepository.findOne({
      where: { email: createUserDto.email, tenantId },
    });

    if (existingUser) {
      throw new BadRequestException('Email already exists in this tenant');
    }

    const user = this.userRepository.create({
      ...createUserDto,
      tenantId,
      gender: createUserDto.gender as Gender,
    });

    const savedUsers = await this.userRepository.save(user);
    return Array.isArray(savedUsers) ? savedUsers[0] : savedUsers;
  }

  private async getRevenueStats(isGlobalView: boolean, tenantId?: string) {
    // This would integrate with a payment/billing system
    // For now, return mock data
    return {
      totalRevenue: 0,
      monthlyRevenue: 0,
      averagePerAppointment: 0,
      growth: 0,
    };
  }

  private async getRecentActivity(isGlobalView: boolean, tenantId?: string) {
    const queryBuilder = this.appointmentRepository
      .createQueryBuilder('appointment')
      .leftJoinAndSelect('appointment.doctor', 'doctor')
      .leftJoinAndSelect('doctor.user', 'doctorUser')
      .leftJoinAndSelect('appointment.patient', 'patient')
      .leftJoinAndSelect('patient.user', 'patientUser');

    if (!isGlobalView) {
      queryBuilder.where('doctorUser.tenantId = :tenantId', { tenantId: tenantId || this.getCurrentTenantId() });
    }

    return queryBuilder
      .orderBy('appointment.updatedAt', 'DESC')
      .limit(10)
      .getMany();
  }

  private async getTopDoctors(isGlobalView: boolean, tenantId?: string) {
    const queryBuilder = this.appointmentRepository
      .createQueryBuilder('appointment')
      .select('doctor.id', 'doctorId')
      .addSelect('doctorUser.firstName', 'firstName')
      .addSelect('doctorUser.lastName', 'lastName')
      .addSelect('doctor.specialization', 'specialization')
      .addSelect('COUNT(appointment.id)', 'appointmentCount')
      .addSelect('AVG(CASE WHEN appointment.status = :completedStatus THEN 1 ELSE 0 END)', 'completionRate')
      .leftJoin('appointment.doctor', 'doctor')
      .leftJoin('doctor.user', 'doctorUser')
      .where('appointment.status = :completedStatus', { completedStatus: AppointmentStatus.COMPLETED });

    if (!isGlobalView) {
      queryBuilder.andWhere('doctorUser.tenantId = :tenantId', { tenantId: tenantId || this.getCurrentTenantId() });
    }

    return queryBuilder
      .groupBy('doctor.id')
      .addGroupBy('doctorUser.firstName')
      .addGroupBy('doctorUser.lastName')
      .addGroupBy('doctor.specialization')
      .orderBy('appointmentCount', 'DESC')
      .limit(5)
      .getRawMany();
  }

  private async checkDatabaseHealth(): Promise<boolean> {
    try {
      await this.userRepository.query('SELECT 1');
      return true;
    } catch (error) {
      return false;
    }
  }

  private async getSystemMetrics() {
    // This would integrate with system monitoring tools
    // For now, return mock data
    return {
      cpuUsage: 45,
      memoryUsage: 60,
      diskUsage: 30,
      activeConnections: 25,
    };
  }

  private getDateRange(startDate?: string, endDate?: string) {
    const end = endDate ? new Date(endDate) : new Date();
    const start = startDate ? new Date(startDate) : new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000); // 30 days ago
    
    return { start, end };
  }

  private async getAppointmentTrends(dateRange: any, isGlobalView: boolean, tenantId?: string) {
    // Implementation for appointment trends analytics
    return [];
  }

  private async getUserGrowth(dateRange: any, isGlobalView: boolean, tenantId?: string) {
    // Implementation for user growth analytics
    return [];
  }

  private async getRevenueTrends(dateRange: any, isGlobalView: boolean, tenantId?: string) {
    // Implementation for revenue trends analytics
    return [];
  }

  private async getPopularTimeSlots(dateRange: any, isGlobalView: boolean, tenantId?: string) {
    // Implementation for popular time slots analytics
    return [];
  }

  private async getDoctorPerformance(dateRange: any, isGlobalView: boolean, tenantId?: string) {
    // Implementation for doctor performance analytics
    return [];
  }

  private getCurrentTenantId(): string {
    // This should be injected from the request context
    // For now, we'll use a placeholder
    return 'current-tenant-id';
  }
}
import { Injectable, NotFoundException, ConflictException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { User, Doctor, Patient } from '../entities';
import { TenantIsolationService } from '../common/services/tenant-isolation.service';
import { CreateUserDto, UpdateUserDto, UpdateProfileDto } from './dto';
import { UserRole } from '../common/enums/user-role.enum';
import { Gender } from '../common/enums/gender.enum';

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Doctor)
    private doctorRepository: Repository<Doctor>,
    @InjectRepository(Patient)
    private patientRepository: Repository<Patient>,
    private tenantIsolationService: TenantIsolationService,
  ) {}

  async create(createUserDto: CreateUserDto): Promise<User> {
    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.userRepository);
    
    // Check if user already exists in this tenant
    const existingUser = await tenantRepo.findOne({
      where: { email: createUserDto.email },
    });

    if (existingUser) {
      throw new ConflictException('User already exists with this email in this tenant');
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(createUserDto.password, 12);

    // Create user
    const user = tenantRepo.create({
      ...createUserDto,
      password: hashedPassword,
      role: createUserDto.role || UserRole.PATIENT,
      dateOfBirth: createUserDto.dateOfBirth ? new Date(createUserDto.dateOfBirth) : undefined,
      gender: createUserDto.gender ? createUserDto.gender as Gender : undefined,
    });

    const savedUsers = await tenantRepo.save(user);
    const savedUser = Array.isArray(savedUsers) ? savedUsers[0] : savedUsers;

    // Create associated profile based on role
    if (savedUser.role === UserRole.DOCTOR) {
      await this.createDoctorProfile(savedUser.id);
    } else if (savedUser.role === UserRole.PATIENT) {
      await this.createPatientProfile(savedUser.id);
    }

    // Return the saved user directly to avoid circular dependency
    return this.sanitizeUser(savedUser);
  }

  async findAll(page: number = 1, limit: number = 10, role?: UserRole): Promise<{ users: User[]; total: number; pages: number }> {
    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.userRepository);
    
    const whereCondition: any = { isActive: true };
    if (role) {
      whereCondition.role = role;
    }

    const [users, total] = await tenantRepo.findAndCount({
      where: whereCondition,
      relations: ['doctor', 'patient'],
      skip: (page - 1) * limit,
      take: limit,
      order: { createdAt: 'DESC' },
    });

    return {
      users: users.map(user => this.sanitizeUser(user)),
      total,
      pages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string): Promise<User> {
    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.userRepository);
    
    const user = await tenantRepo.findOne({
      where: { id, isActive: true },
      relations: ['doctor', 'patient', 'tenant'],
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.sanitizeUser(user);
  }

  async findByEmail(email: string): Promise<User> {
    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.userRepository);
    
    const user = await tenantRepo.findOne({
      where: { email, isActive: true },
      relations: ['doctor', 'patient', 'tenant'],
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user; // Don't sanitize for internal use
  }

  async update(id: string, updateUserDto: UpdateUserDto, currentUserId: string, currentUserRole: UserRole): Promise<User> {
    const user = await this.findOne(id);
    
    // Check permissions
    if (!this.canUpdateUser(currentUserId, currentUserRole, user)) {
      throw new ForbiddenException('You do not have permission to update this user');
    }

    // Check email uniqueness if email is being updated
    if (updateUserDto.email && updateUserDto.email !== user.email) {
      const tenantRepo = this.tenantIsolationService.createTenantRepository(this.userRepository);
      const existingUser = await tenantRepo.findOne({
        where: { email: updateUserDto.email },
      });

      if (existingUser) {
        throw new ConflictException('Email already exists in this tenant');
      }
    }

    // Note: Password updates are handled separately via changePassword method

    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.userRepository);
    await tenantRepo.update(id, updateUserDto);
    
    return this.findOne(id);
  }

  async updateProfile(id: string, updateProfileDto: UpdateProfileDto, currentUserId: string): Promise<User> {
    // Users can only update their own profile
    if (id !== currentUserId) {
      throw new ForbiddenException('You can only update your own profile');
    }

    const user = await this.findOne(id);
    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.userRepository);
    
    await tenantRepo.update(id, updateProfileDto);
    
    return this.findOne(id);
  }

  async changePassword(id: string, currentPassword: string, newPassword: string, currentUserId: string): Promise<void> {
    // Users can only change their own password
    if (id !== currentUserId) {
      throw new ForbiddenException('You can only change your own password');
    }

    const user = await this.findByEmail((await this.findOne(id)).email);
    
    // Verify current password
    const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password);
    if (!isCurrentPasswordValid) {
      throw new ForbiddenException('Current password is incorrect');
    }

    // Hash new password
    const hashedNewPassword = await bcrypt.hash(newPassword, 12);
    
    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.userRepository);
    await tenantRepo.update(id, { password: hashedNewPassword });
  }

  async deactivate(id: string, currentUserRole: UserRole): Promise<void> {
    if (currentUserRole !== UserRole.ADMIN && currentUserRole !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only admins can deactivate users');
    }

    const user = await this.findOne(id);
    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.userRepository);
    
    await tenantRepo.update(id, { isActive: false });
  }

  async activate(id: string, currentUserRole: UserRole): Promise<void> {
    if (currentUserRole !== UserRole.ADMIN && currentUserRole !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only admins can activate users');
    }

    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.userRepository);
    await tenantRepo.update(id, { isActive: true });
  }

  async remove(id: string, currentUserRole: UserRole): Promise<void> {
    if (currentUserRole !== UserRole.ADMIN && currentUserRole !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only admins can delete users');
    }

    const user = await this.findOne(id);
    const tenantRepo = this.tenantIsolationService.createTenantRepository(this.userRepository);
    
    await tenantRepo.softDelete(id);
  }

  async getDoctors(page: number = 1, limit: number = 10): Promise<{ doctors: User[]; total: number; pages: number }> {
    const result = await this.findAll(page, limit, UserRole.DOCTOR);
    return {
      doctors: result.users,
      total: result.total,
      pages: result.pages
    };
  }

  async getPatients(page: number = 1, limit: number = 10): Promise<{ patients: User[]; total: number; pages: number }> {
    const result = await this.findAll(page, limit, UserRole.PATIENT);
    return {
      patients: result.users,
      total: result.total,
      pages: result.pages
    };
  }

  private async createDoctorProfile(userId: string): Promise<void> {
    const tenantDoctorRepo = this.tenantIsolationService.createTenantRepository(this.doctorRepository);
    
    const doctor = tenantDoctorRepo.create({
      userId,
      specialization: '',
      licenseNumber: '',
      consultationDuration: 30,
      consultationFee: 0,
      isAvailableForBooking: true,
    });

    await tenantDoctorRepo.save(doctor);
  }

  private async createPatientProfile(userId: string): Promise<void> {
    const tenantPatientRepo = this.tenantIsolationService.createTenantRepository(this.patientRepository);
    
    const patient = tenantPatientRepo.create({
      userId,
    });

    await tenantPatientRepo.save(patient);
  }

  private canUpdateUser(currentUserId: string, currentUserRole: UserRole, targetUser: User): boolean {
    // Users can update their own profile
    if (currentUserId === targetUser.id) {
      return true;
    }

    // Admins can update any user
    if (currentUserRole === UserRole.ADMIN || currentUserRole === UserRole.SUPER_ADMIN) {
      return true;
    }

    return false;
  }

  private sanitizeUser(user: User): User {
    // Remove sensitive information
    const { password, emailVerificationToken, passwordResetToken, ...sanitizedUser } = user;
    return sanitizedUser as User;
  }
}
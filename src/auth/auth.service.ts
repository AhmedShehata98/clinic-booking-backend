import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { User, Tenant } from '../entities';
import { UserRole } from '../common/enums/user-role.enum';
import { Gender } from '../common/enums/gender.enum';
import { LoginDto, RegisterDto } from './dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Tenant)
    private tenantRepository: Repository<Tenant>,
    private jwtService: JwtService,
  ) {}

  async validateUser(
    email: string,
    password: string,
    tenantId: string,
  ): Promise<User | null> {
    console.log('validateUser called with:', { email, tenantId });

    try {
      const user = await this.userRepository.findOne({
        where: { email, tenantId, isActive: true },
        relations: ['tenant', 'doctor', 'patient'],
      });

      console.log(
        'User found:',
        user
          ? { id: user.id, email: user.email, tenantId: user.tenantId }
          : 'null',
      );

      if (user && (await bcrypt.compare(password, user.password))) {
        console.log('Password validation successful');
        return user;
      }

      console.log('Password validation failed or user not found');
      return null;
    } catch (error) {
      console.error('Error in validateUser:', error.message, error.stack);
      return null;
    }
  }

  async login(loginDto: LoginDto, tenantId: string) {
    const user = await this.validateUser(
      loginDto.email,
      loginDto.password,
      tenantId,
    );

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Update last login
    await this.userRepository.update(user.id, { lastLoginAt: new Date() });

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
      firstName: user.firstName,
      lastName: user.lastName,
    };

    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        isEmailVerified: user.isEmailVerified,
        doctor: user.doctor,
        patient: user.patient,
      },
    };
  }

  async register(registerDto: RegisterDto, tenantId: string) {
    // Check if tenant exists and is active
    const tenant = await this.tenantRepository.findOne({
      where: { id: tenantId, isActive: true },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant not found or inactive');
    }

    // Check if user already exists in this tenant
    const existingUser = await this.userRepository.findOne({
      where: { email: registerDto.email, tenantId },
    });

    if (existingUser) {
      throw new ConflictException('User already exists with this email');
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(registerDto.password, 12);

    // Create user
    const user = this.userRepository.create({
      ...registerDto,
      password: hashedPassword,
      tenantId,
      role: registerDto.role || UserRole.PATIENT,
      dateOfBirth: registerDto.dateOfBirth
        ? new Date(registerDto.dateOfBirth)
        : undefined,
      gender: registerDto.gender as Gender,
    });

    const savedUsers = await this.userRepository.save(user);
    const savedUser = Array.isArray(savedUsers) ? savedUsers[0] : savedUsers;

    // Generate JWT token
    const payload: JwtPayload = {
      sub: savedUser.id,
      email: savedUser.email,
      role: savedUser.role,
      tenantId: savedUser.tenantId,
      firstName: savedUser.firstName,
      lastName: savedUser.lastName,
    };

    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: savedUser.id,
        email: savedUser.email,
        firstName: savedUser.firstName,
        lastName: savedUser.lastName,
        role: savedUser.role,
        isEmailVerified: savedUser.isEmailVerified,
      },
    };
  }

  async findUserById(id: string, tenantId: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { id, tenantId, isActive: true },
      relations: ['tenant', 'doctor', 'patient'],
    });
  }

  async verifyToken(token: string): Promise<JwtPayload> {
    try {
      return this.jwtService.verify(token);
    } catch (error) {
      throw new UnauthorizedException('Invalid token');
    }
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
    tenantId: string,
  ) {
    const user = await this.userRepository.findOne({
      where: { id: userId, tenantId, isActive: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const isCurrentPasswordValid = await bcrypt.compare(
      currentPassword,
      user.password,
    );
    if (!isCurrentPasswordValid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    const hashedNewPassword = await bcrypt.hash(newPassword, 12);
    await this.userRepository.update(userId, { password: hashedNewPassword });

    return { message: 'Password changed successfully' };
  }

  async refreshToken(user: User) {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
      firstName: user.firstName,
      lastName: user.lastName,
    };

    return {
      access_token: this.jwtService.sign(payload),
    };
  }
}

import { Entity, Column, ManyToOne, OneToMany, OneToOne, Index, JoinColumn } from 'typeorm';
import { BaseEntity } from '../common/entities/base.entity';
import { UserRole } from '../common/enums/user-role.enum';
import { Gender } from '../common/enums/gender.enum';
import { Tenant } from './tenant.entity';
import { Doctor } from './doctor.entity';
import { Patient } from './patient.entity';
import { Appointment } from './appointment.entity';

@Entity('users')
@Index(['tenantId', 'email'], { unique: true })
export class User extends BaseEntity {
  @Column({ length: 100 })
  email: string;

  @Column({ length: 255 })
  password: string;

  @Column({ length: 50 })
  firstName: string;

  @Column({ length: 50 })
  lastName: string;

  @Column({ length: 20, nullable: true })
  phone?: string;

  @Column({ type: 'date', nullable: true })
  dateOfBirth?: Date;

  @Column({
    type: 'enum',
    enum: Gender,
    nullable: true,
  })
  gender?: Gender;

  @Column({ type: 'text', nullable: true })
  address?: string;

  @Column({
    type: 'enum',
    enum: UserRole,
    default: UserRole.PATIENT,
  })
  role: UserRole;

  @Column({ default: true })
  isActive: boolean;

  @Column({ default: false })
  isEmailVerified: boolean;

  @Column({ type: 'timestamp with time zone', nullable: true })
  lastLoginAt?: Date;

  @Column({ type: 'timestamp with time zone', nullable: true })
  emailVerifiedAt?: Date;

  @Column({ nullable: true })
  emailVerificationToken?: string;

  @Column({ nullable: true })
  passwordResetToken?: string;

  @Column({ type: 'timestamp with time zone', nullable: true })
  passwordResetExpiresAt?: Date;

  // Tenant relation
  @ManyToOne(() => Tenant, (tenant) => tenant.users, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenantId' })
  tenant: Tenant;

  // Role-specific relations
  @OneToOne(() => Doctor, (doctor) => doctor.user, { cascade: true })
  doctor?: Doctor;

  @OneToOne(() => Patient, (patient) => patient.user, { cascade: true })
  patient?: Patient;



  // Helper methods
  get fullName(): string {
    return `${this.firstName} ${this.lastName}`;
  }

  get isDoctor(): boolean {
    return this.role === UserRole.DOCTOR;
  }

  get isPatient(): boolean {
    return this.role === UserRole.PATIENT;
  }

  get isAdmin(): boolean {
    return this.role === UserRole.ADMIN;
  }

  get isReceptionist(): boolean {
    return this.role === UserRole.RECEPTIONIST;
  }
}
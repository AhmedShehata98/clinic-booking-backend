import { Entity, Column, OneToOne, OneToMany, JoinColumn } from 'typeorm';
import { BaseEntity } from '../common/entities/base.entity';
import { User } from './user.entity';
import { Appointment } from './appointment.entity';
import { DoctorAvailability } from './doctor-availability.entity';
import { Schedule } from './schedule.entity';

@Entity('doctors')
export class Doctor extends BaseEntity {
  @Column({ length: 100 })
  specialization: string;

  @Column({ length: 50, nullable: true })
  licenseNumber?: string;

  @Column({ type: 'text', nullable: true })
  bio?: string;

  @Column({ type: 'text', nullable: true })
  education?: string;

  @Column({ type: 'simple-array', nullable: true })
  languages?: string[];

  @Column({ type: 'int', default: 30 })
  consultationDuration: number; // in minutes

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  consultationFee?: number;

  @Column({ nullable: true })
  profileImage?: string;

  @Column({ default: true })
  isAvailableForBooking: boolean;

  @Column({ type: 'int', default: 0 })
  experienceYears: number;

  @Column({ type: 'json', nullable: true })
  workingHours?: {
    [key: string]: {
      start: string;
      end: string;
      isWorking: boolean;
    };
  };

  // User relation
  @Column('uuid', { unique: true })
  userId: string;

  @OneToOne(() => User, (user) => user.doctor, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId', referencedColumnName: 'id' })
  user: User;

  // Relations
  @OneToMany(() => Appointment, (appointment) => appointment.doctor)
  appointments: Appointment[];

  @OneToMany(() => DoctorAvailability, (availability) => availability.doctor, { cascade: true })
  availabilities: DoctorAvailability[];

  @OneToMany(() => Schedule, (schedule) => schedule.doctor, { cascade: true })
  schedules: Schedule[];

  // Helper methods
  get fullName(): string {
    return this.user ? this.user.fullName : '';
  }

  get email(): string {
    return this.user ? this.user.email : '';
  }

  get phone(): string {
    return this.user?.phone || '';
  }
}
import { Entity, Column, OneToOne, OneToMany, JoinColumn } from 'typeorm';
import { BaseEntity } from '../common/entities/base.entity';
import { User } from './user.entity';
import { Appointment } from './appointment.entity';

@Entity('patients')
export class Patient extends BaseEntity {
  @Column({ type: 'date', nullable: true })
  dateOfBirth?: Date;

  @Column({ length: 10, nullable: true })
  gender?: string;

  @Column({ length: 20, nullable: true })
  bloodType?: string;

  @Column({ type: 'text', nullable: true })
  address?: string;

  @Column({ length: 50, nullable: true })
  city?: string;

  @Column({ length: 50, nullable: true })
  state?: string;

  @Column({ length: 20, nullable: true })
  zipCode?: string;

  @Column({ length: 50, nullable: true })
  country?: string;

  @Column({ length: 100, nullable: true })
  emergencyContactName?: string;

  @Column({ length: 20, nullable: true })
  emergencyContactPhone?: string;

  @Column({ length: 50, nullable: true })
  emergencyContactRelation?: string;

  @Column({ type: 'simple-array', nullable: true })
  allergies?: string[];

  @Column({ type: 'simple-array', nullable: true })
  medications?: string[];

  @Column({ type: 'simple-array', nullable: true })
  medicalHistory?: string[];

  @Column({ length: 50, nullable: true })
  insuranceProvider?: string;

  @Column({ length: 50, nullable: true })
  insurancePolicyNumber?: string;

  @Column({ type: 'text', nullable: true })
  notes?: string;

  // User relation
  @Column('uuid', { unique: true })
  userId: string;

  @OneToOne(() => User, (user) => user.patient, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId', referencedColumnName: 'id' })
  user: User;

  // Relations
  @OneToMany(() => Appointment, (appointment) => appointment.patient)
  appointments: Appointment[];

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

  get age(): number | null {
    if (!this.dateOfBirth) return null;
    const today = new Date();
    const birthDate = new Date(this.dateOfBirth);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    
    return age;
  }
}
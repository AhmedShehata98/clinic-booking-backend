import { Entity, Column, ManyToOne, JoinColumn, Index } from 'typeorm';
import { BaseEntity } from '../common/entities/base.entity';
import { AppointmentStatus } from '../common/enums/appointment-status.enum';
import { Tenant } from './tenant.entity';
import { User } from './user.entity';
import { Doctor } from './doctor.entity';
import { Patient } from './patient.entity';

@Entity('appointments')
@Index(['tenantId', 'doctorId', 'appointmentDate', 'startTime'])
@Index(['tenantId', 'patientId'])
export class Appointment extends BaseEntity {
  @Column({ type: 'date' })
  appointmentDate: Date;

  @Column({ type: 'time' })
  startTime: string;

  @Column({ type: 'time' })
  endTime: string;

  @Column({
    type: 'enum',
    enum: AppointmentStatus,
    default: AppointmentStatus.SCHEDULED,
  })
  status: AppointmentStatus;

  @Column({ type: 'text', nullable: true })
  reason?: string;

  @Column({ type: 'text', nullable: true })
  notes?: string;

  @Column({ type: 'text', nullable: true })
  diagnosis?: string;

  @Column({ type: 'text', nullable: true })
  prescription?: string;

  @Column({ type: 'text', nullable: true })
  followUpInstructions?: string;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  fee?: number;

  @Column({ default: false })
  isPaid: boolean;

  @Column({ type: 'timestamp with time zone', nullable: true })
  checkedInAt?: Date;

  @Column({ type: 'timestamp with time zone', nullable: true })
  completedAt?: Date;

  @Column({ type: 'timestamp with time zone', nullable: true })
  cancelledAt?: Date;

  @Column({ type: 'text', nullable: true })
  cancellationReason?: string;

  // Tenant relation
  @ManyToOne(() => Tenant, (tenant) => tenant.appointments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenantId' })
  tenant: Tenant;

  // Patient relation
  @Column('uuid')
  patientId: string;

  @ManyToOne(() => Patient, (patient) => patient.appointments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'patientId', referencedColumnName: 'userId' })
  patient: Patient;

  // Doctor relation
  @Column('uuid')
  doctorId: string;

  @ManyToOne(() => Doctor, (doctor) => doctor.appointments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'doctorId', referencedColumnName: 'userId' })
  doctor: Doctor;

  // Helper methods
  get duration(): number {
    const start = new Date(`1970-01-01T${this.startTime}`);
    const end = new Date(`1970-01-01T${this.endTime}`);
    return (end.getTime() - start.getTime()) / (1000 * 60); // duration in minutes
  }

  get isUpcoming(): boolean {
    const appointmentDateTime = new Date(`${this.appointmentDate}T${this.startTime}`);
    return appointmentDateTime > new Date() && this.status === AppointmentStatus.SCHEDULED;
  }

  get isPast(): boolean {
    const appointmentDateTime = new Date(`${this.appointmentDate}T${this.endTime}`);
    return appointmentDateTime < new Date();
  }

  get canBeCancelled(): boolean {
    return [AppointmentStatus.SCHEDULED, AppointmentStatus.CONFIRMED].includes(this.status) && this.isUpcoming;
  }

  get canBeRescheduled(): boolean {
    return this.canBeCancelled;
  }
}
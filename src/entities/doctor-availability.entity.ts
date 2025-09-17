import { Entity, Column, ManyToOne, JoinColumn, Index } from 'typeorm';
import { BaseEntity } from '../common/entities/base.entity';
import { Doctor } from './doctor.entity';

@Entity('doctor_availabilities')
@Index(['doctorId', 'date'])
export class DoctorAvailability extends BaseEntity {
  @Column({ type: 'date' })
  date: Date;

  @Column({ type: 'time' })
  startTime: string;

  @Column({ type: 'time' })
  endTime: string;

  @Column({ default: true })
  isAvailable: boolean;

  @Column({ type: 'text', nullable: true })
  reason?: string; // Reason for unavailability

  @Column({ type: 'int', default: 30 })
  slotDuration: number; // in minutes

  @Column({ type: 'int', default: 0 })
  breakDuration: number; // break between slots in minutes

  // Doctor relation
  @Column('uuid')
  doctorId: string;

  @ManyToOne(() => Doctor, (doctor) => doctor.availabilities, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'doctorId' })
  doctor: Doctor;

  // Helper methods
  get totalMinutes(): number {
    const start = new Date(`1970-01-01T${this.startTime}`);
    const end = new Date(`1970-01-01T${this.endTime}`);
    return (end.getTime() - start.getTime()) / (1000 * 60);
  }

  get availableSlots(): string[] {
    if (!this.isAvailable) return [];

    const slots: string[] = [];
    const start = new Date(`1970-01-01T${this.startTime}`);
    const end = new Date(`1970-01-01T${this.endTime}`);
    
    let current = new Date(start);
    
    while (current < end) {
      const slotEnd = new Date(current.getTime() + this.slotDuration * 60000);
      
      if (slotEnd <= end) {
        slots.push(current.toTimeString().slice(0, 5)); // HH:MM format
      }
      
      current = new Date(current.getTime() + (this.slotDuration + this.breakDuration) * 60000);
    }
    
    return slots;
  }
}
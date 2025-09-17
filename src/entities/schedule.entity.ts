import {
  Entity,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { BaseEntity } from '../common/entities/base.entity';
import { Doctor } from './doctor.entity';

@Entity('schedules')
export class Schedule extends BaseEntity {

  @ApiProperty({ example: 'uuid', description: 'Doctor ID' })
  @Column('uuid')
  doctorId: string;

  @ApiProperty({ example: 'monday', description: 'Day of the week' })
  @Column()
  dayOfWeek: string;

  @ApiProperty({ example: '2024-01-15', description: 'Schedule date' })
  @Column({ type: 'date', nullable: true })
  date: Date;

  @ApiProperty({ example: '09:00', description: 'Start time' })
  @Column()
  startTime: string;

  @ApiProperty({ example: '17:00', description: 'End time' })
  @Column()
  endTime: string;

  @ApiProperty({ example: true, description: 'Whether this schedule is available for booking' })
  @Column({ default: true })
  isAvailableForBooking: boolean;

  @ApiProperty({ example: 'Morning shift', description: 'Schedule notes' })
  @Column({ nullable: true })
  notes: string;

  // Relations
  @ManyToOne(() => Doctor, (doctor) => doctor.schedules)
  @JoinColumn({ name: 'doctorId' })
  doctor: Doctor;
}
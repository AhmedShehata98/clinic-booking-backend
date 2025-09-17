import { IsUUID, IsDateString, IsString, IsOptional, IsEnum } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AppointmentType } from '../../common/enums/appointment-type.enum';

export class CreateAppointmentDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000', description: 'Doctor ID' })
  @IsUUID()
  doctorId: string;

  @ApiPropertyOptional({ example: '123e4567-e89b-12d3-a456-426614174001', description: 'Patient ID (required for admin/doctor)' })
  @IsOptional()
  @IsUUID()
  patientId?: string;

  @ApiProperty({ example: '2024-01-15', description: 'Appointment date (YYYY-MM-DD)' })
  @IsDateString()
  appointmentDate: Date;

  @ApiProperty({ example: '10:30', description: 'Appointment time (HH:MM format)' })
  @IsString()
  startTime: string;

  @ApiPropertyOptional({ 
    enum: AppointmentType, 
    example: AppointmentType.CONSULTATION, 
    description: 'Type of appointment' 
  })
  @IsOptional()
  @IsEnum(AppointmentType)
  type?: AppointmentType;

  @ApiPropertyOptional({ example: 'Follow-up consultation for chest pain', description: 'Appointment notes or reason' })
  @IsOptional()
  @IsString()
  notes?: string;
}
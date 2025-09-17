import { PartialType } from '@nestjs/swagger';
import { IsDateString, IsString, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CreateAppointmentDto } from './create-appointment.dto';

export class UpdateAppointmentDto extends PartialType(
  CreateAppointmentDto
) {}

export class RescheduleAppointmentDto {
  @ApiProperty({ example: '2024-01-20', description: 'New appointment date (YYYY-MM-DD)' })
  @IsDateString()
  appointmentDate: Date;

  @ApiProperty({ example: '14:30', description: 'New appointment time (HH:MM format)' })
  @IsString()
  startTime: string;

  @ApiPropertyOptional({ example: 'Rescheduled due to emergency', description: 'Reason for rescheduling' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class CancelAppointmentDto {
  @ApiProperty({ example: 'Patient unable to attend due to illness', description: 'Reason for cancellation' })
  @IsString()
  reason: string;
}

export class CompleteAppointmentDto {
  @ApiProperty({ example: 'Patient examined, prescribed medication', description: 'Consultation notes' })
  @IsString()
  notes: string;
}
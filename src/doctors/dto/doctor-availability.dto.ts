import { IsBoolean, IsDateString, IsString, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class DoctorAvailabilityDto {
  @ApiProperty({ example: true, description: 'Doctor availability status' })
  @IsBoolean()
  isAvailable: boolean;
}

export class DoctorScheduleDto {
  @ApiProperty({ example: '2024-01-15', description: 'Schedule date (YYYY-MM-DD)' })
  @IsDateString()
  date: Date;

  @ApiProperty({ example: '09:00', description: 'Start time (HH:MM format)' })
  @IsString()
  startTime: string;

  @ApiProperty({ example: '17:00', description: 'End time (HH:MM format)' })
  @IsString()
  endTime: string;

  @ApiPropertyOptional({ example: 'Morning shift', description: 'Schedule notes' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ example: true, description: 'Whether this schedule is available for appointments' })
  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;
}
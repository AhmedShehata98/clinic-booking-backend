import { IsString, IsOptional, IsNumber, IsBoolean, Min, Max } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateDoctorDto {
  @ApiPropertyOptional({ example: 'Cardiology', description: 'Doctor specialization' })
  @IsOptional()
  @IsString()
  specialization?: string;

  @ApiPropertyOptional({ example: 'MD12345', description: 'Medical license number' })
  @IsOptional()
  @IsString()
  licenseNumber?: string;

  @ApiPropertyOptional({ example: 'Harvard Medical School', description: 'Education background' })
  @IsOptional()
  @IsString()
  education?: string;

  @ApiPropertyOptional({ example: '10 years of experience in cardiology', description: 'Professional experience' })
  @IsOptional()
  @IsString()
  experience?: string;

  @ApiPropertyOptional({ example: 'English, Spanish', description: 'Languages spoken' })
  @IsOptional()
  @IsString()
  languages?: string;

  @ApiPropertyOptional({ example: 30, description: 'Consultation duration in minutes' })
  @IsOptional()
  @IsNumber()
  @Min(15)
  @Max(180)
  consultationDuration?: number;

  @ApiPropertyOptional({ example: 150.00, description: 'Consultation fee' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  consultationFee?: number;

  @ApiPropertyOptional({ example: true, description: 'Doctor availability status' })
  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;

  @ApiPropertyOptional({ example: 'Experienced cardiologist specializing in heart surgery', description: 'Doctor bio' })
  @IsOptional()
  @IsString()
  bio?: string;
}
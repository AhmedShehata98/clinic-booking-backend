import { IsOptional, IsString, IsDateString, IsEnum } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Gender } from '../../common/enums/gender.enum';

export class UpdatePatientDto {
  @ApiPropertyOptional({ example: 'John', description: 'Patient first name' })
  @IsOptional()
  @IsString()
  firstName?: string;

  @ApiPropertyOptional({ example: 'Doe', description: 'Patient last name' })
  @IsOptional()
  @IsString()
  lastName?: string;

  @ApiPropertyOptional({ example: '+1234567890', description: 'Patient phone number' })
  @IsOptional()
  @IsString()
  phoneNumber?: string;

  @ApiPropertyOptional({ example: '1990-01-15', description: 'Patient date of birth (YYYY-MM-DD)' })
  @IsOptional()
  @IsDateString()
  dateOfBirth?: Date;

  @ApiPropertyOptional({ enum: Gender, example: Gender.MALE, description: 'Patient gender' })
  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender;

  @ApiPropertyOptional({ 
    example: '123 Main St, City, State 12345', 
    description: 'Patient address' 
  })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ 
    example: 'https://example.com/avatar.jpg', 
    description: 'Patient avatar URL' 
  })
  @IsOptional()
  @IsString()
  avatar?: string;

  @ApiPropertyOptional({ 
    example: 'Jane Doe - +1234567890', 
    description: 'Emergency contact information' 
  })
  @IsOptional()
  @IsString()
  emergencyContact?: string;

  @ApiPropertyOptional({ 
    example: ['Diabetes', 'Hypertension'], 
    description: 'Patient medical history' 
  })
  @IsOptional()
  medicalHistory?: string[];

  @ApiPropertyOptional({ 
    example: ['Penicillin', 'Shellfish'], 
    description: 'Known allergies' 
  })
  @IsOptional()
  allergies?: string[];

  @ApiPropertyOptional({ 
    example: ['Metformin 500mg twice daily', 'Aspirin 81mg daily'], 
    description: 'Current medications' 
  })
  @IsOptional()
  medications?: string[];

  @ApiPropertyOptional({ 
    example: 'Blue Cross Blue Shield', 
    description: 'Insurance provider' 
  })
  @IsOptional()
  @IsString()
  insuranceProvider?: string;

  @ApiPropertyOptional({ 
    example: 'Policy #123456', 
    description: 'Insurance policy number' 
  })
  @IsOptional()
  @IsString()
  insurancePolicyNumber?: string;
}
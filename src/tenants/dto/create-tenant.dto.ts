import { IsString, IsNotEmpty, IsOptional, IsEmail, IsObject, MaxLength, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateTenantDto {
  @ApiProperty({
    description: 'Unique subdomain for the tenant',
    example: 'clinic-abc',
    minLength: 3,
    maxLength: 63,
  })
  @IsString({ message: 'Subdomain must be a string' })
  @IsNotEmpty({ message: 'Subdomain is required' })
  @MinLength(3, { message: 'Subdomain must be at least 3 characters long' })
  @MaxLength(63, { message: 'Subdomain must not exceed 63 characters' })
  subdomain: string;

  @ApiProperty({
    description: 'Tenant name',
    example: 'ABC Medical Clinic',
  })
  @IsString({ message: 'Name must be a string' })
  @IsNotEmpty({ message: 'Name is required' })
  @MaxLength(100, { message: 'Name must not exceed 100 characters' })
  name: string;

  @ApiPropertyOptional({
    description: 'Tenant description',
    example: 'A modern medical clinic providing comprehensive healthcare services',
  })
  @IsOptional()
  @IsString({ message: 'Description must be a string' })
  @MaxLength(500, { message: 'Description must not exceed 500 characters' })
  description?: string;

  @ApiPropertyOptional({
    description: 'Contact email',
    example: 'contact@abcclinic.com',
  })
  @IsOptional()
  @IsEmail({}, { message: 'Please provide a valid email address' })
  contactEmail?: string;

  @ApiPropertyOptional({
    description: 'Contact phone number',
    example: '+1234567890',
  })
  @IsOptional()
  @IsString({ message: 'Contact phone must be a string' })
  contactPhone?: string;

  @ApiPropertyOptional({
    description: 'Physical address',
    example: '123 Medical Center Dr, City, State 12345',
  })
  @IsOptional()
  @IsString({ message: 'Address must be a string' })
  @MaxLength(200, { message: 'Address must not exceed 200 characters' })
  address?: string;

  @ApiPropertyOptional({
    description: 'Tenant settings as JSON object',
    example: {
      timezone: 'America/New_York',
      currency: 'USD',
      language: 'en',
      appointmentDuration: 30,
    },
  })
  @IsOptional()
  @IsObject({ message: 'Settings must be an object' })
  settings?: Record<string, any>;

  @ApiPropertyOptional({
    description: 'Branding configuration as JSON object',
    example: {
      primaryColor: '#007bff',
      secondaryColor: '#6c757d',
      logo: 'https://example.com/logo.png',
      favicon: 'https://example.com/favicon.ico',
    },
  })
  @IsOptional()
  @IsObject({ message: 'Branding must be an object' })
  branding?: Record<string, any>;

  @ApiPropertyOptional({
    description: 'Subscription expiration date',
    example: '2024-12-31T23:59:59.000Z',
  })
  @IsOptional()
  @IsString({ message: 'Subscription expiration date must be a string' })
  subscriptionExpiresAt?: string;
}
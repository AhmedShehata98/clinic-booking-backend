import {
  Controller,
  Get,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
  Request,
  ParseUUIDPipe,
  ParseIntPipe,
  DefaultValuePipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
  ApiParam,
} from '@nestjs/swagger';
import { PatientService } from './patient.service';
import { UpdatePatientDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { TenantGuard } from '../auth/guards/tenant.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';
import { AppointmentStatus } from '../common/enums/appointment-status.enum';
import { Patient } from '../entities';

@ApiTags('Patients')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
@Controller('patients')
export class PatientController {
  constructor(private readonly patientService: PatientService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.DOCTOR)
  @ApiOperation({ summary: 'Get all patients with pagination and search' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number (default: 1)' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Items per page (default: 10)' })
  @ApiQuery({ name: 'search', required: false, type: String, description: 'Search by name, email, or emergency contact' })
  @ApiResponse({ status: 200, description: 'Patients retrieved successfully' })
  async findAll(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
    @Query('search') search?: string,
  ) {
    return this.patientService.findAll(page, limit, search);
  }

  @Get('my-profile')
  @Roles(UserRole.PATIENT)
  @ApiOperation({ summary: 'Get current patient profile' })
  @ApiResponse({ status: 200, description: 'Patient profile retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Patient profile not found' })
  async getMyProfile(@Request() req): Promise<Patient> {
    return this.patientService.findByUserId(req.user.id);
  }

  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get patient statistics' })
  @ApiQuery({ name: 'patientId', required: false, type: String, description: 'Filter by patient ID' })
  @ApiResponse({ status: 200, description: 'Statistics retrieved successfully' })
  async getStats(@Query('patientId') patientId?: string) {
    return this.patientService.getStats(patientId);
  }

  @Get('my-stats')
  @Roles(UserRole.PATIENT)
  @ApiOperation({ summary: 'Get current patient statistics' })
  @ApiResponse({ status: 200, description: 'Patient statistics retrieved successfully' })
  async getMyStats(@Request() req) {
    const patient = await this.patientService.findByUserId(req.user.id);
    return this.patientService.getStats(patient.id);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.DOCTOR)
  @ApiOperation({ summary: 'Get patient by ID' })
  @ApiParam({ name: 'id', description: 'Patient ID', type: 'string' })
  @ApiResponse({ status: 200, description: 'Patient retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Patient not found' })
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<Patient> {
    return this.patientService.findOne(id);
  }

  @Get(':id/appointments')
  @ApiOperation({ summary: 'Get patient appointments' })
  @ApiParam({ name: 'id', description: 'Patient ID', type: 'string' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number (default: 1)' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Items per page (default: 10)' })
  @ApiQuery({ name: 'status', required: false, enum: AppointmentStatus, description: 'Filter by status' })
  @ApiResponse({ status: 200, description: 'Patient appointments retrieved successfully' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Patient not found' })
  async getAppointments(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
    @Query('status') status?: AppointmentStatus,
  ) {
    return this.patientService.getAppointments(
      id,
      req.user.id,
      req.user.role,
      page,
      limit,
      status,
    );
  }

  @Patch('my-profile')
  @Roles(UserRole.PATIENT)
  @ApiOperation({ summary: 'Update current patient profile' })
  @ApiResponse({ status: 200, description: 'Patient profile updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @ApiResponse({ status: 404, description: 'Patient profile not found' })
  async updateMyProfile(
    @Body() updatePatientDto: UpdatePatientDto,
    @Request() req,
  ): Promise<Patient> {
    const patient = await this.patientService.findByUserId(req.user.id);
    return this.patientService.update(patient.id, updatePatientDto, req.user.id, req.user.role);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update patient by ID' })
  @ApiParam({ name: 'id', description: 'Patient ID', type: 'string' })
  @ApiResponse({ status: 200, description: 'Patient updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Patient not found' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updatePatientDto: UpdatePatientDto,
    @Request() req,
  ): Promise<Patient> {
    return this.patientService.update(id, updatePatientDto, req.user.id, req.user.role);
  }

  @Patch(':id/deactivate')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Deactivate patient' })
  @ApiParam({ name: 'id', description: 'Patient ID', type: 'string' })
  @ApiResponse({ status: 200, description: 'Patient deactivated successfully' })
  @ApiResponse({ status: 400, description: 'Cannot deactivate patient with upcoming appointments' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Patient not found' })
  async deactivate(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req,
  ): Promise<Patient> {
    return this.patientService.deactivate(id, req.user.id, req.user.role);
  }

  @Patch(':id/activate')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Activate patient' })
  @ApiParam({ name: 'id', description: 'Patient ID', type: 'string' })
  @ApiResponse({ status: 200, description: 'Patient activated successfully' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Patient not found' })
  async activate(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req,
  ): Promise<Patient> {
    return this.patientService.activate(id, req.user.id, req.user.role);
  }
}
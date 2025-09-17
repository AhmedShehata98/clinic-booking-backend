import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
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
import { DoctorService } from './doctor.service';
import { UpdateDoctorDto, DoctorAvailabilityDto, DoctorScheduleDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { TenantGuard } from '../auth/guards/tenant.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';
import { AppointmentStatus } from '../common/enums/appointment-status.enum';
import { Doctor, Schedule } from '../entities';

@ApiTags('Doctors')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
@Controller('doctors')
export class DoctorController {
  constructor(private readonly doctorService: DoctorService) {}

  @Get()
  @ApiOperation({ summary: 'Get all doctors with pagination' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number (default: 1)' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Items per page (default: 10)' })
  @ApiQuery({ name: 'specialization', required: false, type: String, description: 'Filter by specialization' })
  @ApiResponse({ status: 200, description: 'Doctors retrieved successfully' })
  async findAll(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
    @Query('specialization') specialization?: string,
  ) {
    return this.doctorService.findAll(page, limit, specialization);
  }

  @Get('specializations')
  @ApiOperation({ summary: 'Get all available specializations' })
  @ApiResponse({ status: 200, description: 'Specializations retrieved successfully' })
  async getSpecializations(): Promise<string[]> {
    return this.doctorService.getSpecializations();
  }

  @Get('profile')
  @Roles(UserRole.DOCTOR)
  @ApiOperation({ summary: 'Get current doctor profile' })
  @ApiResponse({ status: 200, description: 'Doctor profile retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Doctor profile not found' })
  async getProfile(@Request() req): Promise<Doctor> {
    return this.doctorService.findByUserId(req.user.id);
  }

  @Patch('profile')
  @Roles(UserRole.DOCTOR)
  @ApiOperation({ summary: 'Update current doctor profile' })
  @ApiResponse({ status: 200, description: 'Doctor profile updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async updateProfile(
    @Request() req,
    @Body() updateDoctorDto: UpdateDoctorDto,
  ): Promise<Doctor> {
    return this.doctorService.updateProfile(req.user.id, updateDoctorDto, req.user.id);
  }

  @Get('schedule')
  @Roles(UserRole.DOCTOR)
  @ApiOperation({ summary: 'Get current doctor schedule' })
  @ApiQuery({ name: 'startDate', required: false, type: String, description: 'Start date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDate', required: false, type: String, description: 'End date (YYYY-MM-DD)' })
  @ApiResponse({ status: 200, description: 'Schedule retrieved successfully' })
  async getMySchedule(
    @Request() req,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ): Promise<Schedule[]> {
    const doctor = await this.doctorService.findByUserId(req.user.id);
    return this.doctorService.getSchedule(doctor.id, startDate, endDate);
  }

  @Post('schedule')
  @Roles(UserRole.DOCTOR, UserRole.ADMIN)
  @ApiOperation({ summary: 'Create doctor schedule' })
  @ApiResponse({ status: 201, description: 'Schedule created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request or schedule conflict' })
  async createMySchedule(
    @Request() req,
    @Body() scheduleDto: DoctorScheduleDto,
  ): Promise<Schedule> {
    const doctor = await this.doctorService.findByUserId(req.user.id);
    return this.doctorService.createSchedule(doctor.id, scheduleDto, req.user.id, req.user.role);
  }

  @Get('appointments')
  @Roles(UserRole.DOCTOR)
  @ApiOperation({ summary: 'Get current doctor appointments' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number (default: 1)' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Items per page (default: 10)' })
  @ApiQuery({ name: 'status', required: false, enum: AppointmentStatus, description: 'Filter by status' })
  @ApiResponse({ status: 200, description: 'Appointments retrieved successfully' })
  async getMyAppointments(
    @Request() req,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
    @Query('status') status?: AppointmentStatus,
  ) {
    const doctor = await this.doctorService.findByUserId(req.user.id);
    return this.doctorService.getAppointments(doctor.id, page, limit, status);
  }

  @Get('stats')
  @Roles(UserRole.DOCTOR)
  @ApiOperation({ summary: 'Get current doctor statistics' })
  @ApiResponse({ status: 200, description: 'Statistics retrieved successfully' })
  async getMyStats(@Request() req) {
    const doctor = await this.doctorService.findByUserId(req.user.id);
    return this.doctorService.getStats(doctor.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get doctor by ID' })
  @ApiParam({ name: 'id', description: 'Doctor ID', type: 'string' })
  @ApiResponse({ status: 200, description: 'Doctor retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Doctor not found' })
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<Doctor> {
    return this.doctorService.findOne(id);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update doctor by ID' })
  @ApiParam({ name: 'id', description: 'Doctor ID', type: 'string' })
  @ApiResponse({ status: 200, description: 'Doctor updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Doctor not found' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDoctorDto: UpdateDoctorDto,
    @Request() req,
  ): Promise<Doctor> {
    return this.doctorService.update(id, updateDoctorDto, req.user.id, req.user.role);
  }

  @Patch(':id/availability')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Set doctor availability' })
  @ApiParam({ name: 'id', description: 'Doctor ID', type: 'string' })
  @ApiResponse({ status: 200, description: 'Availability updated successfully' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Doctor not found' })
  async setAvailability(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() availabilityDto: DoctorAvailabilityDto,
    @Request() req,
  ): Promise<Doctor> {
    return this.doctorService.setAvailability(id, availabilityDto, req.user.id, req.user.role);
  }

  @Get(':id/schedule')
  @ApiOperation({ summary: 'Get doctor schedule by ID' })
  @ApiParam({ name: 'id', description: 'Doctor ID', type: 'string' })
  @ApiQuery({ name: 'startDate', required: false, type: String, description: 'Start date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDate', required: false, type: String, description: 'End date (YYYY-MM-DD)' })
  @ApiResponse({ status: 200, description: 'Schedule retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Doctor not found' })
  async getSchedule(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ): Promise<Schedule[]> {
    return this.doctorService.getSchedule(id, startDate, endDate);
  }

  @Post(':id/schedule')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Create schedule for doctor' })
  @ApiParam({ name: 'id', description: 'Doctor ID', type: 'string' })
  @ApiResponse({ status: 201, description: 'Schedule created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request or schedule conflict' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async createSchedule(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() scheduleDto: DoctorScheduleDto,
    @Request() req,
  ): Promise<Schedule> {
    return this.doctorService.createSchedule(id, scheduleDto, req.user.id, req.user.role);
  }

  @Patch('schedule/:scheduleId')
  @Roles(UserRole.DOCTOR, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update schedule' })
  @ApiParam({ name: 'scheduleId', description: 'Schedule ID', type: 'string' })
  @ApiResponse({ status: 200, description: 'Schedule updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request or schedule conflict' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Schedule not found' })
  async updateSchedule(
    @Param('scheduleId', ParseUUIDPipe) scheduleId: string,
    @Body() scheduleDto: Partial<DoctorScheduleDto>,
    @Request() req,
  ): Promise<Schedule> {
    return this.doctorService.updateSchedule(scheduleId, scheduleDto, req.user.id, req.user.role);
  }

  @Delete('schedule/:scheduleId')
  @Roles(UserRole.DOCTOR, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Delete schedule' })
  @ApiParam({ name: 'scheduleId', description: 'Schedule ID', type: 'string' })
  @ApiResponse({ status: 200, description: 'Schedule deleted successfully' })
  @ApiResponse({ status: 400, description: 'Cannot delete schedule with existing appointments' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Schedule not found' })
  async deleteSchedule(
    @Param('scheduleId', ParseUUIDPipe) scheduleId: string,
    @Request() req,
  ): Promise<{ message: string }> {
    await this.doctorService.deleteSchedule(scheduleId, req.user.id, req.user.role);
    return { message: 'Schedule deleted successfully' };
  }

  @Get(':id/appointments')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get doctor appointments by ID' })
  @ApiParam({ name: 'id', description: 'Doctor ID', type: 'string' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number (default: 1)' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Items per page (default: 10)' })
  @ApiQuery({ name: 'status', required: false, enum: AppointmentStatus, description: 'Filter by status' })
  @ApiResponse({ status: 200, description: 'Appointments retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Doctor not found' })
  async getAppointments(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
    @Query('status') status?: AppointmentStatus,
  ) {
    return this.doctorService.getAppointments(id, page, limit, status);
  }

  @Get(':id/stats')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get doctor statistics by ID' })
  @ApiParam({ name: 'id', description: 'Doctor ID', type: 'string' })
  @ApiResponse({ status: 200, description: 'Statistics retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Doctor not found' })
  async getStats(@Param('id', ParseUUIDPipe) id: string) {
    return this.doctorService.getStats(id);
  }
}
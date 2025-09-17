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
import { AppointmentService } from './appointment.service';
import { CreateAppointmentDto, UpdateAppointmentDto, RescheduleAppointmentDto, CancelAppointmentDto, CompleteAppointmentDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { TenantGuard } from '../auth/guards/tenant.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';
import { AppointmentStatus } from '../common/enums/appointment-status.enum';
import { Appointment } from '../entities';

@ApiTags('Appointments')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
@Controller('appointments')
export class AppointmentController {
  constructor(private readonly appointmentService: AppointmentService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new appointment' })
  @ApiResponse({ status: 201, description: 'Appointment created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request or appointment conflict' })
  @ApiResponse({ status: 404, description: 'Doctor or patient not found' })
  async create(
    @Body() createAppointmentDto: CreateAppointmentDto,
    @Request() req,
  ): Promise<Appointment> {
    return this.appointmentService.create(createAppointmentDto, req.user.id, req.user.role);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.DOCTOR)
  @ApiOperation({ summary: 'Get all appointments with pagination and filters' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number (default: 1)' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Items per page (default: 10)' })
  @ApiQuery({ name: 'status', required: false, enum: AppointmentStatus, description: 'Filter by status' })
  @ApiQuery({ name: 'doctorId', required: false, type: String, description: 'Filter by doctor ID' })
  @ApiQuery({ name: 'patientId', required: false, type: String, description: 'Filter by patient ID' })
  @ApiQuery({ name: 'startDate', required: false, type: String, description: 'Filter from date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDate', required: false, type: String, description: 'Filter to date (YYYY-MM-DD)' })
  @ApiResponse({ status: 200, description: 'Appointments retrieved successfully' })
  async findAll(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
    @Query('status') status?: AppointmentStatus,
    @Query('doctorId') doctorId?: string,
    @Query('patientId') patientId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const filters = { status, doctorId, patientId, startDate, endDate };
    return this.appointmentService.findAll(page, limit, filters);
  }

  @Get('my-appointments')
  @ApiOperation({ summary: 'Get current user appointments' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number (default: 1)' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Items per page (default: 10)' })
  @ApiQuery({ name: 'status', required: false, enum: AppointmentStatus, description: 'Filter by status' })
  @ApiResponse({ status: 200, description: 'User appointments retrieved successfully' })
  async getMyAppointments(
    @Request() req,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
    @Query('status') status?: AppointmentStatus,
  ) {
    return this.appointmentService.findByUser(req.user.id, req.user.role, page, limit, status);
  }

  @Get('available-slots/:doctorId')
  @ApiOperation({ summary: 'Get available appointment slots for a doctor' })
  @ApiParam({ name: 'doctorId', description: 'Doctor ID', type: 'string' })
  @ApiQuery({ name: 'date', required: true, type: String, description: 'Date to check availability (YYYY-MM-DD)' })
  @ApiResponse({ status: 200, description: 'Available slots retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Doctor not found' })
  async getAvailableSlots(
    @Param('doctorId', ParseUUIDPipe) doctorId: string,
    @Query('date') date: string,
  ): Promise<string[]> {
    return this.appointmentService.getAvailableSlots(doctorId, date);
  }

  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get appointment statistics' })
  @ApiQuery({ name: 'doctorId', required: false, type: String, description: 'Filter by doctor ID' })
  @ApiQuery({ name: 'patientId', required: false, type: String, description: 'Filter by patient ID' })
  @ApiResponse({ status: 200, description: 'Statistics retrieved successfully' })
  async getStats(
    @Query('doctorId') doctorId?: string,
    @Query('patientId') patientId?: string,
  ) {
    return this.appointmentService.getStats(doctorId, patientId);
  }

  @Get('my-stats')
  @Roles(UserRole.DOCTOR, UserRole.PATIENT)
  @ApiOperation({ summary: 'Get current user appointment statistics' })
  @ApiResponse({ status: 200, description: 'User statistics retrieved successfully' })
  async getMyStats(@Request() req) {
    if (req.user.role === UserRole.DOCTOR) {
      const doctor = await this.appointmentService['getDoctorByUserId'](req.user.id);
      return this.appointmentService.getStats(doctor.id);
    } else if (req.user.role === UserRole.PATIENT) {
      const patient = await this.appointmentService['getPatientByUserId'](req.user.id);
      return this.appointmentService.getStats(undefined, patient.id);
    }
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get appointment by ID' })
  @ApiParam({ name: 'id', description: 'Appointment ID', type: 'string' })
  @ApiResponse({ status: 200, description: 'Appointment retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Appointment not found' })
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<Appointment> {
    return this.appointmentService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update appointment by ID' })
  @ApiParam({ name: 'id', description: 'Appointment ID', type: 'string' })
  @ApiResponse({ status: 200, description: 'Appointment updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Appointment not found' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateAppointmentDto: UpdateAppointmentDto,
    @Request() req,
  ): Promise<Appointment> {
    return this.appointmentService.update(id, updateAppointmentDto, req.user.id, req.user.role);
  }

  @Patch(':id/reschedule')
  @ApiOperation({ summary: 'Reschedule appointment' })
  @ApiParam({ name: 'id', description: 'Appointment ID', type: 'string' })
  @ApiResponse({ status: 200, description: 'Appointment rescheduled successfully' })
  @ApiResponse({ status: 400, description: 'Bad request or appointment conflict' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Appointment not found' })
  async reschedule(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() rescheduleDto: RescheduleAppointmentDto,
    @Request() req,
  ): Promise<Appointment> {
    return this.appointmentService.reschedule(id, rescheduleDto, req.user.id, req.user.role);
  }

  @Patch(':id/cancel')
  @ApiOperation({ summary: 'Cancel appointment' })
  @ApiParam({ name: 'id', description: 'Appointment ID', type: 'string' })
  @ApiResponse({ status: 200, description: 'Appointment cancelled successfully' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Appointment not found' })
  async cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() cancelDto: CancelAppointmentDto,
    @Request() req,
  ): Promise<Appointment> {
    return this.appointmentService.cancel(id, cancelDto.reason, req.user.id, req.user.role);
  }

  @Patch(':id/complete')
  @Roles(UserRole.DOCTOR, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Complete appointment' })
  @ApiParam({ name: 'id', description: 'Appointment ID', type: 'string' })
  @ApiResponse({ status: 200, description: 'Appointment completed successfully' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Appointment not found' })
  async complete(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() completeDto: CompleteAppointmentDto,
    @Request() req,
  ): Promise<Appointment> {
    return this.appointmentService.complete(id, completeDto.notes, req.user.id, req.user.role);
  }
}
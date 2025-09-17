import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Request,
  ParseIntPipe,
  DefaultValuePipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { AdminService } from './admin.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { TenantGuard } from '../auth/guards/tenant.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';
import { AppointmentStatus } from '../common/enums/appointment-status.enum';
import { CreateTenantDto } from '../tenants/dto';
import { CreateUserDto } from '../users/dto';

@ApiTags('Admin')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Get admin dashboard statistics' })
  @ApiQuery({ name: 'tenantId', required: false, type: String, description: 'Tenant ID (Super Admin only)' })
  @ApiResponse({ status: 200, description: 'Dashboard statistics retrieved successfully' })
  async getDashboard(
    @Request() req,
    @Query('tenantId') tenantId?: string,
  ) {
    return this.adminService.getDashboardStats(req.user.role, tenantId);
  }

  @Get('system/health')
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get system health status' })
  @ApiResponse({ status: 200, description: 'System health retrieved successfully' })
  async getSystemHealth() {
    return this.adminService.getSystemHealth();
  }

  @Get('users')
  @ApiOperation({ summary: 'Get user management data with pagination and filters' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number (default: 1)' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Items per page (default: 10)' })
  @ApiQuery({ name: 'role', required: false, enum: UserRole, description: 'Filter by user role' })
  @ApiQuery({ name: 'search', required: false, type: String, description: 'Search by name or email' })
  @ApiQuery({ name: 'tenantId', required: false, type: String, description: 'Tenant ID (Super Admin only)' })
  @ApiResponse({ status: 200, description: 'Users retrieved successfully' })
  async getUserManagement(
    @Request() req,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
    @Query('role') role?: UserRole,
    @Query('search') search?: string,
    @Query('tenantId') tenantId?: string,
  ) {
    return this.adminService.getUserManagement(
      req.user.role,
      page,
      limit,
      role,
      search,
      tenantId,
    );
  }

  @Get('tenants')
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get tenant management data with pagination and search' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number (default: 1)' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Items per page (default: 10)' })
  @ApiQuery({ name: 'search', required: false, type: String, description: 'Search by name, subdomain, or email' })
  @ApiResponse({ status: 200, description: 'Tenants retrieved successfully' })
  async getTenantManagement(
    @Request() req,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
    @Query('search') search?: string,
  ) {
    return this.adminService.getTenantManagement(req.user.role, page, limit, search);
  }

  @Get('appointments')
  @ApiOperation({ summary: 'Get appointment management data with pagination and filters' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number (default: 1)' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Items per page (default: 10)' })
  @ApiQuery({ name: 'status', required: false, enum: AppointmentStatus, description: 'Filter by status' })
  @ApiQuery({ name: 'doctorId', required: false, type: String, description: 'Filter by doctor ID' })
  @ApiQuery({ name: 'patientId', required: false, type: String, description: 'Filter by patient ID' })
  @ApiQuery({ name: 'startDate', required: false, type: String, description: 'Filter from date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDate', required: false, type: String, description: 'Filter to date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'tenantId', required: false, type: String, description: 'Tenant ID (Super Admin only)' })
  @ApiResponse({ status: 200, description: 'Appointments retrieved successfully' })
  async getAppointmentManagement(
    @Request() req,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
    @Query('status') status?: AppointmentStatus,
    @Query('doctorId') doctorId?: string,
    @Query('patientId') patientId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('tenantId') tenantId?: string,
  ) {
    return this.adminService.getAppointmentManagement(
      req.user.role,
      page,
      limit,
      status,
      doctorId,
      patientId,
      startDate,
      endDate,
      tenantId,
    );
  }

  @Get('analytics')
  @ApiOperation({ summary: 'Get analytics data for charts and reports' })
  @ApiQuery({ name: 'startDate', required: false, type: String, description: 'Start date for analytics (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDate', required: false, type: String, description: 'End date for analytics (YYYY-MM-DD)' })
  @ApiQuery({ name: 'tenantId', required: false, type: String, description: 'Tenant ID (Super Admin only)' })
  @ApiResponse({ status: 200, description: 'Analytics data retrieved successfully' })
  async getAnalytics(
    @Request() req,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('tenantId') tenantId?: string,
  ) {
    return this.adminService.getAnalytics(
      req.user.role,
      startDate,
      endDate,
      tenantId,
    );
  }

  @Post('tenants')
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Create a new tenant' })
  @ApiResponse({ status: 201, description: 'Tenant created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request or subdomain already exists' })
  @ApiResponse({ status: 403, description: 'Forbidden - Super Admin only' })
  async createTenant(
    @Body() createTenantDto: CreateTenantDto,
    @Request() req,
  ) {
    return this.adminService.createTenant(createTenantDto, req.user.role);
  }

  @Post('users')
  @ApiOperation({ summary: 'Create a new user' })
  @ApiQuery({ name: 'tenantId', required: false, type: String, description: 'Tenant ID (defaults to current tenant)' })
  @ApiResponse({ status: 201, description: 'User created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request or email already exists' })
  @ApiResponse({ status: 403, description: 'Forbidden - Admin only' })
  async createUser(
    @Body() createUserDto: CreateUserDto,
    @Request() req,
    @Query('tenantId') tenantId?: string,
  ) {
    const targetTenantId = tenantId || req.user.tenantId;
    return this.adminService.createUser(createUserDto, targetTenantId, req.user.role);
  }

  @Get('reports/appointments')
  @ApiOperation({ summary: 'Generate appointment reports' })
  @ApiQuery({ name: 'startDate', required: false, type: String, description: 'Start date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDate', required: false, type: String, description: 'End date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'doctorId', required: false, type: String, description: 'Filter by doctor ID' })
  @ApiQuery({ name: 'format', required: false, type: String, description: 'Report format (json, csv)' })
  @ApiQuery({ name: 'tenantId', required: false, type: String, description: 'Tenant ID (Super Admin only)' })
  @ApiResponse({ status: 200, description: 'Report generated successfully' })
  async generateAppointmentReport(
    @Request() req,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('doctorId') doctorId?: string,
    @Query('format') format: string = 'json',
    @Query('tenantId') tenantId?: string,
  ) {
    // This would generate detailed reports
    // For now, return the same data as appointment management
    return this.adminService.getAppointmentManagement(
      req.user.role,
      1,
      1000, // Large limit for reports
      undefined,
      doctorId,
      undefined,
      startDate,
      endDate,
      tenantId,
    );
  }

  @Get('reports/revenue')
  @ApiOperation({ summary: 'Generate revenue reports' })
  @ApiQuery({ name: 'startDate', required: false, type: String, description: 'Start date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDate', required: false, type: String, description: 'End date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'groupBy', required: false, type: String, description: 'Group by (day, week, month)' })
  @ApiQuery({ name: 'tenantId', required: false, type: String, description: 'Tenant ID (Super Admin only)' })
  @ApiResponse({ status: 200, description: 'Revenue report generated successfully' })
  async generateRevenueReport(
    @Request() req,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('groupBy') groupBy: string = 'month',
    @Query('tenantId') tenantId?: string,
  ) {
    // This would integrate with billing/payment systems
    // For now, return mock data
    return {
      totalRevenue: 0,
      periodRevenue: [],
      topServices: [],
      paymentMethods: [],
    };
  }

  @Get('reports/users')
  @ApiOperation({ summary: 'Generate user reports' })
  @ApiQuery({ name: 'startDate', required: false, type: String, description: 'Start date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDate', required: false, type: String, description: 'End date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'role', required: false, enum: UserRole, description: 'Filter by role' })
  @ApiQuery({ name: 'tenantId', required: false, type: String, description: 'Tenant ID (Super Admin only)' })
  @ApiResponse({ status: 200, description: 'User report generated successfully' })
  async generateUserReport(
    @Request() req,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('role') role?: UserRole,
    @Query('tenantId') tenantId?: string,
  ) {
    return this.adminService.getUserManagement(
      req.user.role,
      1,
      1000, // Large limit for reports
      role,
      undefined,
      tenantId,
    );
  }
}
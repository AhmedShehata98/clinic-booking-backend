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
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { TenantService } from './tenant.service';
import { CreateTenantDto, UpdateTenantDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { UserRole } from '../common/enums/user-role.enum';

@ApiTags('Tenants')
@Controller('tenants')
export class TenantController {
  constructor(private readonly tenantService: TenantService) {}

  @Post()
  @Public()
  @ApiOperation({ summary: 'Create a new tenant' })
  @ApiResponse({
    status: 201,
    description: 'Tenant created successfully',
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        subdomain: { type: 'string' },
        name: { type: 'string' },
        description: { type: 'string' },
        contactEmail: { type: 'string' },
        contactPhone: { type: 'string' },
        address: { type: 'string' },
        isActive: { type: 'boolean' },
        settings: { type: 'object' },
        branding: { type: 'object' },
        subscriptionExpiresAt: { type: 'string' },
        createdAt: { type: 'string' },
        updatedAt: { type: 'string' },
      },
    },
  })
  @ApiResponse({ status: 409, description: 'Subdomain already exists' })
  @ApiResponse({ status: 400, description: 'Invalid subdomain format' })
  async create(@Body() createTenantDto: CreateTenantDto) {
    return this.tenantService.create(createTenantDto);
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get all tenants (Super Admin only)' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Items per page' })
  @ApiResponse({
    status: 200,
    description: 'Tenants retrieved successfully',
    schema: {
      type: 'object',
      properties: {
        tenants: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              subdomain: { type: 'string' },
              name: { type: 'string' },
              isActive: { type: 'boolean' },
              createdAt: { type: 'string' },
            },
          },
        },
        total: { type: 'number' },
        pages: { type: 'number' },
      },
    },
  })
  async findAll(
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '10',
  ) {
    return this.tenantService.findAll(parseInt(page), parseInt(limit));
  }

  @Get('by-subdomain/:subdomain')
  @Public()
  @ApiOperation({ summary: 'Get tenant by subdomain' })
  @ApiResponse({
    status: 200,
    description: 'Tenant found',
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        subdomain: { type: 'string' },
        name: { type: 'string' },
        description: { type: 'string' },
        branding: { type: 'object' },
        settings: { type: 'object' },
        isActive: { type: 'boolean' },
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Tenant not found' })
  async findBySubdomain(@Param('subdomain') subdomain: string) {
    return this.tenantService.findBySubdomain(subdomain);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get tenant by ID' })
  @ApiResponse({
    status: 200,
    description: 'Tenant found',
  })
  @ApiResponse({ status: 404, description: 'Tenant not found' })
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.tenantService.findOne(id);
  }

  @Get(':id/stats')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get tenant statistics' })
  @ApiResponse({
    status: 200,
    description: 'Tenant statistics retrieved',
    schema: {
      type: 'object',
      properties: {
        tenantId: { type: 'string' },
        name: { type: 'string' },
        subdomain: { type: 'string' },
        isActive: { type: 'boolean' },
        stats: {
          type: 'object',
          properties: {
            totalUsers: { type: 'number' },
            totalDoctors: { type: 'number' },
            totalPatients: { type: 'number' },
            totalAppointments: { type: 'number' },
            activeAppointments: { type: 'number' },
          },
        },
      },
    },
  })
  async getStats(@Param('id', ParseUUIDPipe) id: string) {
    return this.tenantService.getStats(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Update tenant' })
  @ApiResponse({
    status: 200,
    description: 'Tenant updated successfully',
  })
  @ApiResponse({ status: 404, description: 'Tenant not found' })
  @ApiResponse({ status: 409, description: 'Subdomain already exists' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateTenantDto: UpdateTenantDto,
  ) {
    return this.tenantService.update(id, updateTenantDto);
  }

  @Patch(':id/settings')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Update tenant settings' })
  @ApiResponse({
    status: 200,
    description: 'Tenant settings updated successfully',
  })
  async updateSettings(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() settings: Record<string, any>,
  ) {
    return this.tenantService.updateSettings(id, settings);
  }

  @Patch(':id/branding')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Update tenant branding' })
  @ApiResponse({
    status: 200,
    description: 'Tenant branding updated successfully',
  })
  async updateBranding(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() branding: Record<string, any>,
  ) {
    return this.tenantService.updateBranding(id, branding);
  }

  @Patch(':id/activate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Activate tenant (Super Admin only)' })
  @ApiResponse({
    status: 200,
    description: 'Tenant activated successfully',
  })
  async activate(@Param('id', ParseUUIDPipe) id: string) {
    return this.tenantService.activate(id);
  }

  @Patch(':id/deactivate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Deactivate tenant (Super Admin only)' })
  @ApiResponse({
    status: 200,
    description: 'Tenant deactivated successfully',
  })
  async deactivate(@Param('id', ParseUUIDPipe) id: string) {
    return this.tenantService.deactivate(id);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Delete tenant (Super Admin only)' })
  @ApiResponse({
    status: 200,
    description: 'Tenant deleted successfully',
  })
  @ApiResponse({ status: 404, description: 'Tenant not found' })
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.tenantService.remove(id);
    return { message: 'Tenant deleted successfully' };
  }
}
import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Tenant } from '../entities';
import { CreateTenantDto, UpdateTenantDto } from './dto';

@Injectable()
export class TenantService {
  constructor(
    @InjectRepository(Tenant)
    private tenantRepository: Repository<Tenant>,
  ) {}

  async create(createTenantDto: CreateTenantDto): Promise<Tenant> {
    // Check if subdomain already exists
    const existingTenant = await this.tenantRepository.findOne({
      where: { subdomain: createTenantDto.subdomain },
    });

    if (existingTenant) {
      throw new ConflictException('Subdomain already exists');
    }

    // Validate subdomain format
    if (!this.isValidSubdomain(createTenantDto.subdomain)) {
      throw new BadRequestException(
        'Invalid subdomain format. Use only lowercase letters, numbers, and hyphens.',
      );
    }

    const tenant = this.tenantRepository.create({
      ...createTenantDto,
      isActive: true,
    });

    return this.tenantRepository.save(tenant);
  }

  async findAll(page: number = 1, limit: number = 10): Promise<{ tenants: Tenant[]; total: number; pages: number }> {
    const [tenants, total] = await this.tenantRepository.findAndCount({
      skip: (page - 1) * limit,
      take: limit,
      order: { createdAt: 'DESC' },
    });

    return {
      tenants,
      total,
      pages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string): Promise<Tenant> {
    const tenant = await this.tenantRepository.findOne({
      where: { id },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    return tenant;
  }

  async findBySubdomain(subdomain: string): Promise<Tenant> {
    const tenant = await this.tenantRepository.findOne({
      where: { subdomain, isActive: true },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    return tenant;
  }

  async update(id: string, updateTenantDto: UpdateTenantDto): Promise<Tenant> {
    const tenant = await this.findOne(id);

    // If updating subdomain, check for conflicts
    if (updateTenantDto.subdomain && updateTenantDto.subdomain !== tenant.subdomain) {
      const existingTenant = await this.tenantRepository.findOne({
        where: { subdomain: updateTenantDto.subdomain },
      });

      if (existingTenant) {
        throw new ConflictException('Subdomain already exists');
      }

      if (!this.isValidSubdomain(updateTenantDto.subdomain)) {
        throw new BadRequestException(
          'Invalid subdomain format. Use only lowercase letters, numbers, and hyphens.',
        );
      }
    }

    Object.assign(tenant, updateTenantDto);
    return this.tenantRepository.save(tenant);
  }

  async remove(id: string): Promise<void> {
    const tenant = await this.findOne(id);
    await this.tenantRepository.softDelete(id);
  }

  async activate(id: string): Promise<Tenant> {
    const tenant = await this.findOne(id);
    tenant.isActive = true;
    return this.tenantRepository.save(tenant);
  }

  async deactivate(id: string): Promise<Tenant> {
    const tenant = await this.findOne(id);
    tenant.isActive = false;
    return this.tenantRepository.save(tenant);
  }

  async updateSettings(id: string, settings: Record<string, any>): Promise<Tenant> {
    const tenant = await this.findOne(id);
    tenant.settings = { ...tenant.settings, ...settings };
    return this.tenantRepository.save(tenant);
  }

  async updateBranding(id: string, branding: Record<string, any>): Promise<Tenant> {
    const tenant = await this.findOne(id);
    tenant.branding = { ...tenant.branding, ...branding };
    return this.tenantRepository.save(tenant);
  }

  async getStats(id: string): Promise<any> {
    const tenant = await this.findOne(id);
    
    // In a real implementation, you would calculate actual statistics
    // For now, returning mock data structure
    return {
      tenantId: tenant.id,
      name: tenant.name,
      subdomain: tenant.subdomain,
      isActive: tenant.isActive,
      createdAt: tenant.createdAt,
      subscriptionExpiresAt: tenant.subscriptionExpiresAt,
      stats: {
        totalUsers: 0,
        totalDoctors: 0,
        totalPatients: 0,
        totalAppointments: 0,
        activeAppointments: 0,
      },
    };
  }

  private isValidSubdomain(subdomain: string): boolean {
    // Subdomain validation rules:
    // - Only lowercase letters, numbers, and hyphens
    // - Must start and end with alphanumeric character
    // - Length between 3 and 63 characters
    const subdomainRegex = /^[a-z0-9]([a-z0-9-]{1,61}[a-z0-9])?$/;
    return subdomainRegex.test(subdomain);
  }
}
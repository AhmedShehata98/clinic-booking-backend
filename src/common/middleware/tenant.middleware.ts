import { Injectable, NestMiddleware, BadRequestException, NotFoundException } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Tenant } from '../../entities';

// Extend Express Request interface to include tenant properties
declare global {
  namespace Express {
    interface Request {
      tenantId?: string;
      tenant?: Tenant;
      subdomain?: string;
    }
  }
}

@Injectable()
export class TenantMiddleware implements NestMiddleware {
  constructor(
    @InjectRepository(Tenant)
    private tenantRepository: Repository<Tenant>,
  ) {}

  async use(req: Request, res: Response, next: NextFunction) {
    try {
      // Extract tenant information from various sources
      const tenantInfo = await this.extractTenantInfo(req);
      
      if (tenantInfo) {
        req.tenantId = tenantInfo.tenant.id;
        req.tenant = tenantInfo.tenant;
        req.subdomain = tenantInfo.subdomain;
      }
      
      next();
    } catch (error) {
      next(error);
    }
  }

  private async extractTenantInfo(req: Request): Promise<{ tenant: Tenant; subdomain?: string } | null> {
    let tenant: Tenant | null = null;
    let subdomain: string | undefined;

    // Priority order for tenant extraction:
    // 1. Header (x-tenant-id) - direct tenant ID
    // 2. Subdomain extraction from host header
    // 3. Query parameter (tenantId)
    // 4. Body parameter (tenantId)

    // Method 1: Direct tenant ID from header
    const tenantIdFromHeader = req.headers['x-tenant-id'] as string;
    if (tenantIdFromHeader) {
      tenant = await this.findTenantById(tenantIdFromHeader);
      if (tenant) {
        return { tenant };
      }
    }

    // Method 2: Subdomain extraction
    if (req.headers.host) {
      const extractedSubdomain = this.extractSubdomainFromHost(req.headers.host);
      if (extractedSubdomain) {
        subdomain = extractedSubdomain;
        tenant = await this.findTenantBySubdomain(subdomain);
        if (tenant) {
          return { tenant, subdomain };
        }
      }
    }

    // Method 3: Query parameter
    const tenantIdFromQuery = req.query.tenantId as string;
    if (tenantIdFromQuery) {
      tenant = await this.findTenantById(tenantIdFromQuery);
      if (tenant) {
        return { tenant };
      }
    }

    // Method 4: Body parameter (for POST/PUT requests)
    const tenantIdFromBody = req.body?.tenantId as string;
    if (tenantIdFromBody) {
      tenant = await this.findTenantById(tenantIdFromBody);
      if (tenant) {
        return { tenant };
      }
    }

    return null;
  }

  private extractSubdomainFromHost(host: string): string | null {
    // Remove port if present
    const hostWithoutPort = host.split(':')[0];
    const parts = hostWithoutPort.split('.');
    
    // For development (localhost), check for patterns like:
    // - clinic1.localhost
    // - localhost:3000 (no subdomain)
    if (hostWithoutPort.includes('localhost')) {
      if (parts.length >= 2 && parts[0] !== 'localhost') {
        return parts[0]; // Return subdomain part
      }
      return null;
    }
    
    // For production domains like clinic1.yourdomain.com
    // We need at least 3 parts: [subdomain, domain, tld]
    if (parts.length >= 3 && parts[0] !== 'www') {
      return parts[0];
    }
    
    return null;
  }

  private async findTenantById(tenantId: string): Promise<Tenant | null> {
    try {
      return await this.tenantRepository.findOne({
        where: { id: tenantId, isActive: true },
      });
    } catch (error) {
      return null;
    }
  }

  private async findTenantBySubdomain(subdomain: string): Promise<Tenant | null> {
    try {
      return await this.tenantRepository.findOne({
        where: { subdomain, isActive: true },
      });
    } catch (error) {
      return null;
    }
  }
}
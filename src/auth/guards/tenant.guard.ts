import { Injectable, CanActivate, ExecutionContext, BadRequestException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Check if the route is public
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    
    const request = context.switchToHttp().getRequest();
    
    if (isPublic) {
      // For public routes, we still need tenant context for login/register
      // Extract tenant ID from header if available
      const tenantIdFromHeader = request.headers['x-tenant-id'] as string;
      if (tenantIdFromHeader) {
        request.tenantId = tenantIdFromHeader;
      }
      return true;
    }

    // Check if tenant information was set by the middleware
    if (!request.tenantId || !request.tenant) {
      throw new BadRequestException(
        'Tenant context is required. Please provide tenant information via subdomain, header (x-tenant-id), or request parameter.',
      );
    }
    
    return true;
  }
}
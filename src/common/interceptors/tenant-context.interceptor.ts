import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { TenantIsolationService } from '../services/tenant-isolation.service';

@Injectable()
export class TenantContextInterceptor implements NestInterceptor {
  constructor(private tenantIsolationService: TenantIsolationService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    
    // Set tenant ID in the isolation service if available
    const tenantId = request.tenantId || request.headers['x-tenant-id'];
    if (tenantId && this.tenantIsolationService) {
      this.tenantIsolationService.setTenantId(tenantId);
    }
    
    return next.handle();
  }
}
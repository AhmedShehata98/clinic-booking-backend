import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Tenant } from '../entities';
import { TenantMiddleware } from './middleware/tenant.middleware';
import { TenantIsolationService } from './services/tenant-isolation.service';
import { TenantContextInterceptor } from './interceptors/tenant-context.interceptor';

@Module({
  imports: [TypeOrmModule.forFeature([Tenant])],
  providers: [
    TenantIsolationService,
    {
      provide: APP_INTERCEPTOR,
      useClass: TenantContextInterceptor,
    },
  ],
  exports: [TenantIsolationService],
})
export class CommonModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(TenantMiddleware)
      .forRoutes('*'); // Apply to all routes
  }
}
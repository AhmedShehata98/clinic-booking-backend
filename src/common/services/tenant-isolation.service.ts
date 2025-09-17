import { Injectable, Scope } from '@nestjs/common';
import { Repository, SelectQueryBuilder, FindManyOptions, FindOneOptions } from 'typeorm';
import { BaseEntity } from '../entities/base.entity';

@Injectable({ scope: Scope.REQUEST })
export class TenantIsolationService {
  private tenantId: string;

  setTenantId(tenantId: string) {
    this.tenantId = tenantId;
  }

  getTenantId(): string {
    return this.tenantId;
  }

  /**
   * Apply tenant isolation to a query builder
   */
  applyTenantFilter<T extends BaseEntity>(
    queryBuilder: SelectQueryBuilder<T>,
    alias?: string,
  ): SelectQueryBuilder<T> {
    if (!this.tenantId) {
      throw new Error('Tenant ID not set in TenantIsolationService');
    }

    const tableAlias = alias || queryBuilder.alias;
    return queryBuilder.andWhere(`${tableAlias}.tenantId = :tenantId`, {
      tenantId: this.tenantId,
    });
  }

  /**
   * Apply tenant isolation to find options
   */
  applyTenantToFindOptions<T extends BaseEntity>(
    options: FindManyOptions<T> | FindOneOptions<T> = {},
  ): FindManyOptions<T> | FindOneOptions<T> {
    if (!this.tenantId) {
      throw new Error('Tenant ID not set in TenantIsolationService');
    }

    return {
      ...options,
      where: {
        ...options.where,
        tenantId: this.tenantId as any,
      },
    };
  }

  /**
   * Create a tenant-aware repository wrapper
   */
  createTenantRepository<T extends BaseEntity>(repository: Repository<T>) {
    return {
      find: (options?: FindManyOptions<T>) => {
        return repository.find(this.applyTenantToFindOptions(options));
      },
      
      findOne: (options?: FindOneOptions<T>) => {
        return repository.findOne(this.applyTenantToFindOptions(options));
      },
      
      findAndCount: (options?: FindManyOptions<T>) => {
        return repository.findAndCount(this.applyTenantToFindOptions(options));
      },
      
      count: (options?: FindManyOptions<T>) => {
        return repository.count(this.applyTenantToFindOptions(options));
      },
      
      save: (entity: T | T[]) => {
        if (Array.isArray(entity)) {
          entity.forEach(e => e.tenantId = this.tenantId);
          return repository.save(entity as T[]);
        } else {
          entity.tenantId = this.tenantId;
          return repository.save(entity as T);
        }
      },
      
      create: (entityLike?: Partial<T>) => {
        if (!entityLike) {
          const entity = repository.create() as T;
          entity.tenantId = this.tenantId;
          return entity;
        }
        const entity = repository.create(entityLike as any) as unknown as T;
        entity.tenantId = this.tenantId;
        return entity;
      },
      
      update: (criteria: any, partialEntity: any) => {
        // Add tenant filter to update criteria
        const tenantCriteria = {
          ...criteria,
          tenantId: this.tenantId,
        };
        return repository.update(tenantCriteria, partialEntity);
      },
      
      delete: (criteria: any) => {
        // Add tenant filter to delete criteria
        const tenantCriteria = {
          ...criteria,
          tenantId: this.tenantId,
        };
        return repository.delete(tenantCriteria);
      },
      
      softDelete: (criteria: any) => {
        // Add tenant filter to soft delete criteria
        const tenantCriteria = {
          ...criteria,
          tenantId: this.tenantId,
        };
        return repository.softDelete(tenantCriteria);
      },
      
      createQueryBuilder: (alias?: string) => {
        const queryBuilder = repository.createQueryBuilder(alias);
        return this.applyTenantFilter(queryBuilder, alias);
      },
      
      // Expose original repository for advanced operations
      repository,
    };
  }

  /**
   * Validate that an entity belongs to the current tenant
   */
  validateTenantOwnership<T extends BaseEntity>(entity: T): boolean {
    if (!this.tenantId) {
      throw new Error('Tenant ID not set in TenantIsolationService');
    }
    
    return entity.tenantId === this.tenantId;
  }

  /**
   * Ensure entity has correct tenant ID before saving
   */
  ensureTenantId<T extends BaseEntity>(entity: T): T {
    if (!this.tenantId) {
      throw new Error('Tenant ID not set in TenantIsolationService');
    }
    
    entity.tenantId = this.tenantId;
    return entity;
  }
}
import { Entity, Column, OneToMany, Index } from 'typeorm';
import { TenantBaseEntity } from '../common/entities/tenant-base.entity';
import { User } from './user.entity';
import { Appointment } from './appointment.entity';

@Entity('tenants')
@Index(['subdomain'], { unique: true })
export class Tenant extends TenantBaseEntity {
  @Column({ unique: true, length: 50 })
  subdomain: string;

  @Column({ length: 100 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ length: 20, nullable: true })
  phone?: string;

  @Column({ length: 100, nullable: true })
  email?: string;

  @Column({ type: 'text', nullable: true })
  address?: string;

  @Column({ length: 50, nullable: true })
  city?: string;

  @Column({ length: 50, nullable: true })
  state?: string;

  @Column({ length: 20, nullable: true })
  zipCode?: string;

  @Column({ length: 50, nullable: true })
  country?: string;

  @Column({ type: 'json', nullable: true })
  settings?: Record<string, any>;

  @Column({ type: 'json', nullable: true })
  branding?: {
    logo?: string;
    primaryColor?: string;
    secondaryColor?: string;
    theme?: string;
  };

  @Column({ default: true })
  isActive: boolean;

  @Column({ type: 'timestamp with time zone', nullable: true })
  subscriptionExpiresAt?: Date;

  // Relations
  @OneToMany(() => User, (user) => user.tenant)
  users: User[];

  @OneToMany(() => Appointment, (appointment) => appointment.tenant)
  appointments: Appointment[];
}
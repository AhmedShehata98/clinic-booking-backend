const { DataSource } = require('typeorm');
const { config } = require('dotenv');

config();

const dataSource = new DataSource({
  type: 'postgres',
  host: process.env.DATABASE_HOST || 'localhost',
  port: parseInt(process.env.DATABASE_PORT) || 5432,
  username: process.env.DATABASE_USERNAME || 'postgres',
  password: process.env.DATABASE_PASSWORD || 'password',
  database: process.env.DATABASE_NAME || 'clinic_booking_system',
  synchronize: false,
  logging: true,
});

async function runMigration() {
  try {
    await dataSource.initialize();
    console.log('Database connected successfully');
    
    // Create basic tables manually
    await dataSource.query(`
      CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
      
      CREATE TYPE "user_role_enum" AS ENUM('SUPER_ADMIN', 'ADMIN', 'DOCTOR', 'PATIENT', 'RECEPTIONIST');
      CREATE TYPE "appointment_status_enum" AS ENUM('SCHEDULED', 'CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW');
      
      CREATE TABLE IF NOT EXISTS "tenants" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deletedAt" TIMESTAMP WITH TIME ZONE,
        "subdomain" character varying(50) NOT NULL,
        "name" character varying(100) NOT NULL,
        "description" text,
        "contactPhone" character varying(20),
        "contactEmail" character varying(100),
        "address" text,
        "settings" json,
        "branding" json,
        "isActive" boolean NOT NULL DEFAULT true,
        "subscriptionExpiresAt" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "PK_tenants" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_tenants_subdomain" UNIQUE ("subdomain")
      );
      
      CREATE TABLE IF NOT EXISTS "users" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deletedAt" TIMESTAMP WITH TIME ZONE,
        "email" character varying(100) NOT NULL,
        "password" character varying(255) NOT NULL,
        "firstName" character varying(50) NOT NULL,
        "lastName" character varying(50) NOT NULL,
        "phone" character varying(20),
        "role" "user_role_enum" NOT NULL DEFAULT 'PATIENT',
        "isActive" boolean NOT NULL DEFAULT true,
        "isEmailVerified" boolean NOT NULL DEFAULT false,
        "lastLoginAt" TIMESTAMP WITH TIME ZONE,
        "tenantId" uuid NOT NULL,
        CONSTRAINT "PK_users" PRIMARY KEY ("id"),
        CONSTRAINT "FK_users_tenant" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE
      );
      
      CREATE INDEX IF NOT EXISTS "IDX_users_tenant_email" ON "users" ("tenantId", "email");
      CREATE INDEX IF NOT EXISTS "IDX_tenants_subdomain" ON "tenants" ("subdomain");
    `);
    
    console.log('Basic database schema created successfully');
    
  } catch (error) {
    console.error('Migration failed:', error);
  } finally {
    await dataSource.destroy();
  }
}

runMigration();
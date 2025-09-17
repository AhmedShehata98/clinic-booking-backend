import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialMigration1700000000000 implements MigrationInterface {
  name = 'InitialMigration1700000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create tenants table
    await queryRunner.query(`
      CREATE TABLE "tenants" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deletedAt" TIMESTAMP WITH TIME ZONE,
        "subdomain" character varying(50) NOT NULL,
        "name" character varying(100) NOT NULL,
        "description" text,
        "phone" character varying(20),
        "email" character varying(100),
        "address" text,
        "city" character varying(50),
        "state" character varying(50),
        "zipCode" character varying(20),
        "country" character varying(50),
        "settings" json,
        "branding" json,
        "isActive" boolean NOT NULL DEFAULT true,
        "subscriptionExpiresAt" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "PK_tenants" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_tenants_subdomain" UNIQUE ("subdomain")
      )
    `);

    // Create users table
    await queryRunner.query(`
      CREATE TYPE "user_role_enum" AS ENUM('ADMIN', 'DOCTOR', 'PATIENT', 'RECEPTIONIST');
      
      CREATE TABLE "users" (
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
        "emailVerifiedAt" TIMESTAMP WITH TIME ZONE,
        "emailVerificationToken" character varying,
        "passwordResetToken" character varying,
        "passwordResetExpiresAt" TIMESTAMP WITH TIME ZONE,
        "tenantId" uuid NOT NULL,
        CONSTRAINT "PK_users" PRIMARY KEY ("id"),
        CONSTRAINT "FK_users_tenant" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE
      )
    `);

    // Create doctors table
    await queryRunner.query(`
      CREATE TABLE "doctors" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deletedAt" TIMESTAMP WITH TIME ZONE,
        "specialization" character varying(100) NOT NULL,
        "licenseNumber" character varying(50),
        "bio" text,
        "education" text,
        "languages" text,
        "consultationDuration" integer NOT NULL DEFAULT 30,
        "consultationFee" numeric(10,2),
        "profileImage" character varying,
        "isAvailableForBooking" boolean NOT NULL DEFAULT true,
        "experienceYears" integer NOT NULL DEFAULT 0,
        "workingHours" json,
        "userId" uuid NOT NULL,
        CONSTRAINT "PK_doctors" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_doctors_userId" UNIQUE ("userId"),
        CONSTRAINT "FK_doctors_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);

    // Create patients table
    await queryRunner.query(`
      CREATE TABLE "patients" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deletedAt" TIMESTAMP WITH TIME ZONE,
        "dateOfBirth" date,
        "gender" character varying(10),
        "bloodType" character varying(20),
        "address" text,
        "city" character varying(50),
        "state" character varying(50),
        "zipCode" character varying(20),
        "country" character varying(50),
        "emergencyContactName" character varying(100),
        "emergencyContactPhone" character varying(20),
        "emergencyContactRelation" character varying(50),
        "allergies" text,
        "medications" text,
        "medicalHistory" text,
        "insuranceProvider" character varying(50),
        "insurancePolicyNumber" character varying(50),
        "notes" text,
        "userId" uuid NOT NULL,
        CONSTRAINT "PK_patients" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_patients_userId" UNIQUE ("userId"),
        CONSTRAINT "FK_patients_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);

    // Create appointments table
    await queryRunner.query(`
      CREATE TYPE "appointment_status_enum" AS ENUM('SCHEDULED', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW');
      
      CREATE TABLE "appointments" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deletedAt" TIMESTAMP WITH TIME ZONE,
        "appointmentDate" date NOT NULL,
        "startTime" time NOT NULL,
        "endTime" time NOT NULL,
        "status" "appointment_status_enum" NOT NULL DEFAULT 'SCHEDULED',
        "reason" text,
        "notes" text,
        "diagnosis" text,
        "prescription" text,
        "followUpInstructions" text,
        "fee" numeric(10,2),
        "isPaid" boolean NOT NULL DEFAULT false,
        "checkedInAt" TIMESTAMP WITH TIME ZONE,
        "completedAt" TIMESTAMP WITH TIME ZONE,
        "cancelledAt" TIMESTAMP WITH TIME ZONE,
        "cancellationReason" text,
        "tenantId" uuid NOT NULL,
        "patientId" uuid NOT NULL,
        "doctorId" uuid NOT NULL,
        CONSTRAINT "PK_appointments" PRIMARY KEY ("id"),
        CONSTRAINT "FK_appointments_tenant" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_appointments_patient" FOREIGN KEY ("patientId") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_appointments_doctor" FOREIGN KEY ("doctorId") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);

    // Create doctor_availabilities table
    await queryRunner.query(`
      CREATE TABLE "doctor_availabilities" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deletedAt" TIMESTAMP WITH TIME ZONE,
        "date" date NOT NULL,
        "startTime" time NOT NULL,
        "endTime" time NOT NULL,
        "isAvailable" boolean NOT NULL DEFAULT true,
        "reason" text,
        "slotDuration" integer NOT NULL DEFAULT 30,
        "breakDuration" integer NOT NULL DEFAULT 0,
        "doctorId" uuid NOT NULL,
        CONSTRAINT "PK_doctor_availabilities" PRIMARY KEY ("id"),
        CONSTRAINT "FK_doctor_availabilities_doctor" FOREIGN KEY ("doctorId") REFERENCES "doctors"("id") ON DELETE CASCADE
      )
    `);

    // Create indexes
    await queryRunner.query(`CREATE INDEX "IDX_tenants_subdomain" ON "tenants" ("subdomain")`);
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_users_tenant_email" ON "users" ("tenantId", "email")`);
    await queryRunner.query(`CREATE INDEX "IDX_appointments_tenant_doctor_date_time" ON "appointments" ("tenantId", "doctorId", "appointmentDate", "startTime")`);
    await queryRunner.query(`CREATE INDEX "IDX_appointments_tenant_patient" ON "appointments" ("tenantId", "patientId")`);
    await queryRunner.query(`CREATE INDEX "IDX_doctor_availabilities_doctor_date" ON "doctor_availabilities" ("doctorId", "date")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop indexes
    await queryRunner.query(`DROP INDEX "IDX_doctor_availabilities_doctor_date"`);
    await queryRunner.query(`DROP INDEX "IDX_appointments_tenant_patient"`);
    await queryRunner.query(`DROP INDEX "IDX_appointments_tenant_doctor_date_time"`);
    await queryRunner.query(`DROP INDEX "IDX_users_tenant_email"`);
    await queryRunner.query(`DROP INDEX "IDX_tenants_subdomain"`);

    // Drop tables
    await queryRunner.query(`DROP TABLE "doctor_availabilities"`);
    await queryRunner.query(`DROP TABLE "appointments"`);
    await queryRunner.query(`DROP TABLE "patients"`);
    await queryRunner.query(`DROP TABLE "doctors"`);
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP TABLE "tenants"`);

    // Drop enums
    await queryRunner.query(`DROP TYPE "appointment_status_enum"`);
    await queryRunner.query(`DROP TYPE "user_role_enum"`);
  }
}
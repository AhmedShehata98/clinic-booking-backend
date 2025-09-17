import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import {
  Tenant,
  User,
  Doctor,
  Patient,
  Appointment,
  Schedule,
} from '../../entities';
import { UserRole } from '../../common/enums/user-role.enum';
import { Gender } from '../../common/enums/gender.enum';
import { AppointmentStatus } from '../../common/enums/appointment-status.enum';
// import { AppointmentType } from '../../common/enums/appointment-type.enum';

@Injectable()
export class SeedService {
  constructor(
    @InjectRepository(Tenant)
    private tenantRepository: Repository<Tenant>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Doctor)
    private doctorRepository: Repository<Doctor>,
    @InjectRepository(Patient)
    private patientRepository: Repository<Patient>,
    @InjectRepository(Appointment)
    private appointmentRepository: Repository<Appointment>,
    @InjectRepository(Schedule)
    private scheduleRepository: Repository<Schedule>,
  ) {}

  async seedAll() {
    console.log('🌱 Starting database seeding...');

    // Clear existing data
    await this.clearDatabase();

    // Create tenants
    const tenants = await this.createTenants();
    console.log(`✅ Created ${tenants.length} tenants`);

    // Create users for each tenant
    const users = await this.createUsers(tenants);
    console.log(`✅ Created ${users.length} users`);

    // Create doctor profiles
    const doctors = await this.createDoctors(
      users.filter((u) => u.role === UserRole.DOCTOR),
    );
    console.log(`✅ Created ${doctors.length} doctors`);

    // Create patient profiles
    const patients = await this.createPatients(
      users.filter((u) => u.role === UserRole.PATIENT),
    );
    console.log(`✅ Created ${patients.length} patients`);

    // Create doctor schedules
    const schedules = await this.createSchedules(doctors);
    console.log(`✅ Created ${schedules.length} schedules`);

    // Create appointments
    const appointments = await this.createAppointments(doctors, patients);
    console.log(`✅ Created ${appointments.length} appointments`);

    console.log('🎉 Database seeding completed successfully!');
  }

  private async clearDatabase() {
    console.log('🧹 Clearing existing data...');
    await this.appointmentRepository.query(
      'TRUNCATE TABLE appointments RESTART IDENTITY CASCADE',
    );
    await this.scheduleRepository.query(
      'TRUNCATE TABLE schedules RESTART IDENTITY CASCADE',
    );
    await this.patientRepository.query(
      'TRUNCATE TABLE patients RESTART IDENTITY CASCADE',
    );
    await this.doctorRepository.query(
      'TRUNCATE TABLE doctors RESTART IDENTITY CASCADE',
    );
    await this.userRepository.query(
      'TRUNCATE TABLE users RESTART IDENTITY CASCADE',
    );
    await this.tenantRepository.query(
      'TRUNCATE TABLE tenants RESTART IDENTITY CASCADE',
    );
  }

  private async createTenants(): Promise<Tenant[]> {
    const tenants: Tenant[] = [];
    const tenantData = [
      {
        name: 'City Medical Center',
        subdomain: 'citymedical',
        contactEmail: 'admin@citymedical.com',
        contactPhone: '+1-555-0101',
        address: '123 Medical Plaza, Downtown City, ST 12345',
        settings: {
          appointmentDuration: 30,
          workingHours: { start: '08:00', end: '18:00' },
          workingDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
          timezone: 'America/New_York',
        },
        branding: {
          primaryColor: '#2563eb',
          secondaryColor: '#1e40af',
          logo: 'https://example.com/citymedical-logo.png',
        },
        isActive: true,
      },
      {
        name: 'Wellness Family Clinic',
        subdomain: 'wellnessfamily',
        contactEmail: 'contact@wellnessfamily.com',
        contactPhone: '+1-555-0202',
        address: '456 Health Street, Suburbia, ST 67890',
        settings: {
          appointmentDuration: 45,
          workingHours: { start: '09:00', end: '17:00' },
          workingDays: [
            'monday',
            'tuesday',
            'wednesday',
            'thursday',
            'friday',
            'saturday',
          ],
          timezone: 'America/Los_Angeles',
        },
        branding: {
          primaryColor: '#059669',
          secondaryColor: '#047857',
          logo: 'https://example.com/wellness-logo.png',
        },
        isActive: true,
      },
      {
        name: 'Metro Specialist Center',
        subdomain: 'metrospecialist',
        contactEmail: 'info@metrospecialist.com',
        contactPhone: '+1-555-0303',
        address: '789 Specialist Ave, Metro City, ST 13579',
        settings: {
          appointmentDuration: 60,
          workingHours: { start: '07:00', end: '19:00' },
          workingDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
          timezone: 'America/Chicago',
        },
        branding: {
          primaryColor: '#dc2626',
          secondaryColor: '#b91c1c',
          logo: 'https://example.com/metro-logo.png',
        },
        isActive: true,
      },
    ];

    // const tenants = [];
    for (const data of tenantData) {
      const tenant = this.tenantRepository.create(data);
      tenants.push(await this.tenantRepository.save(tenant));
    }

    return tenants;
  }

  private async createUsers(tenants: Tenant[]): Promise<User[]> {
    const users: User[] = [];
    const hashedPassword = await bcrypt.hash('password123', 10);

    for (const tenant of tenants) {
      // Create super admin (only for first tenant)
      if (tenant.subdomain === 'citymedical') {
        const superAdmin = this.userRepository.create({
          email: 'superadmin@clinicbooking.com',
          password: hashedPassword,
          firstName: 'Super',
          lastName: 'Admin',
          role: UserRole.SUPER_ADMIN,
          tenantId: tenant.id,
          isActive: true,
          phone: '+1-555-0001',
        });
        users.push(await this.userRepository.save(superAdmin));
      }

      // Create tenant admin
      const admin = this.userRepository.create({
        email: `admin@${tenant.subdomain}.com`,
        password: hashedPassword,
        firstName: 'Admin',
        lastName: 'User',
        role: UserRole.ADMIN,
        tenantId: tenant.id,
        isActive: true,
        phone: `+1-555-${tenant.subdomain.slice(-4).padStart(4, '0')}`,
      });
      users.push(await this.userRepository.save(admin));

      // Create doctors
      const doctorData = [
        {
          email: `dr.smith@${tenant.subdomain}.com`,
          firstName: 'John',
          lastName: 'Smith',
          specialization: 'Cardiology',
          phoneNumber: '+1-555-1001',
          gender: Gender.MALE,
          dateOfBirth: new Date('1975-03-15'),
        },
        {
          email: `dr.johnson@${tenant.subdomain}.com`,
          firstName: 'Sarah',
          lastName: 'Johnson',
          specialization: 'Pediatrics',
          phoneNumber: '+1-555-1002',
          gender: Gender.FEMALE,
          dateOfBirth: new Date('1980-07-22'),
        },
        {
          email: `dr.williams@${tenant.subdomain}.com`,
          firstName: 'Michael',
          lastName: 'Williams',
          specialization: 'Orthopedics',
          phoneNumber: '+1-555-1003',
          gender: Gender.MALE,
          dateOfBirth: new Date('1978-11-08'),
        },
        {
          email: `dr.brown@${tenant.subdomain}.com`,
          firstName: 'Emily',
          lastName: 'Brown',
          specialization: 'Dermatology',
          phoneNumber: '+1-555-1004',
          gender: Gender.FEMALE,
          dateOfBirth: new Date('1982-05-12'),
        },
      ];

      for (const docData of doctorData) {
        const doctor = this.userRepository.create({
          ...docData,
          password: hashedPassword,
          role: UserRole.DOCTOR,
          tenantId: tenant.id,
          isActive: true,
        });
        users.push(await this.userRepository.save(doctor));
      }

      // Create patients
      const patientData = [
        {
          firstName: 'Alice',
          lastName: 'Anderson',
          gender: Gender.FEMALE,
          dateOfBirth: new Date('1990-01-15'),
        },
        {
          firstName: 'Bob',
          lastName: 'Baker',
          gender: Gender.MALE,
          dateOfBirth: new Date('1985-06-20'),
        },
        {
          firstName: 'Carol',
          lastName: 'Clark',
          gender: Gender.FEMALE,
          dateOfBirth: new Date('1992-09-10'),
        },
        {
          firstName: 'David',
          lastName: 'Davis',
          gender: Gender.MALE,
          dateOfBirth: new Date('1988-12-05'),
        },
        {
          firstName: 'Emma',
          lastName: 'Evans',
          gender: Gender.FEMALE,
          dateOfBirth: new Date('1995-03-25'),
        },
        {
          firstName: 'Frank',
          lastName: 'Fisher',
          gender: Gender.MALE,
          dateOfBirth: new Date('1983-08-14'),
        },
        {
          firstName: 'Grace',
          lastName: 'Garcia',
          gender: Gender.FEMALE,
          dateOfBirth: new Date('1991-11-30'),
        },
        {
          firstName: 'Henry',
          lastName: 'Harris',
          gender: Gender.MALE,
          dateOfBirth: new Date('1987-04-18'),
        },
        {
          firstName: 'Ivy',
          lastName: 'Jackson',
          gender: Gender.FEMALE,
          dateOfBirth: new Date('1993-07-07'),
        },
        {
          firstName: 'Jack',
          lastName: 'Johnson',
          gender: Gender.MALE,
          dateOfBirth: new Date('1989-10-22'),
        },
      ];

      for (let i = 0; i < patientData.length; i++) {
        const patData = patientData[i];
        const patient = this.userRepository.create({
          email: `${patData.firstName.toLowerCase()}.${patData.lastName.toLowerCase()}@email.com`,
          password: hashedPassword,
          firstName: patData.firstName,
          lastName: patData.lastName,
          role: UserRole.PATIENT,
          tenantId: tenant.id,
          isActive: true,
          phone: `+1-555-2${String(i).padStart(3, '0')}`,
        });
        users.push(await this.userRepository.save(patient));
      }
    }

    return users;
  }

  private async createDoctors(doctorUsers: User[]): Promise<Doctor[]> {
    const doctors: Doctor[] = [];
    const specializations = [
      'Cardiology',
      'Pediatrics',
      'Orthopedics',
      'Dermatology',
    ];
    const licenseNumbers = ['MD123456', 'MD234567', 'MD345678', 'MD456789'];

    for (let i = 0; i < doctorUsers.length; i++) {
      const user = doctorUsers[i];
      const specializationIndex = i % specializations.length;

      const doctor = this.doctorRepository.create({
        userId: user.id,
        tenantId: user.tenantId,
        specialization: specializations[specializationIndex],
        licenseNumber: `${licenseNumbers[specializationIndex]}-${user.tenantId.slice(-4)}`,
        experienceYears: Math.floor(Math.random() * 20) + 5, // 5-25 years
        education: `MD from ${['Harvard Medical School', 'Johns Hopkins', 'Mayo Clinic', 'Stanford Medical'][specializationIndex]}`,
        consultationDuration: 30 + specializationIndex * 15, // 30, 45, 60, 75 minutes
        consultationFee: 150 + specializationIndex * 50, // $150, $200, $250, $300
        bio: `Experienced ${specializations[specializationIndex]} specialist with over ${Math.floor(Math.random() * 15) + 5} years of practice.`,
        isAvailableForBooking: true,
      });
      doctors.push(await this.doctorRepository.save(doctor));
    }

    return doctors;
  }

  private async createPatients(patientUsers: User[]): Promise<Patient[]> {
    const patients: Patient[] = [];
    const emergencyContacts = [
      'John Doe - +1-555-9001',
      'Jane Smith - +1-555-9002',
      'Bob Johnson - +1-555-9003',
      'Alice Brown - +1-555-9004',
    ];

    for (let i = 0; i < patientUsers.length; i++) {
      const user = patientUsers[i];

      const patient = this.patientRepository.create({
        userId: user.id,
        tenantId: user.tenantId,
        emergencyContactName:
          emergencyContacts[i % emergencyContacts.length].split(' - ')[0],
        emergencyContactPhone:
          emergencyContacts[i % emergencyContacts.length].split(' - ')[1],
        emergencyContactRelation: 'Emergency Contact',
        medicalHistory:
          i % 3 === 0
            ? ['Diabetes', 'Hypertension']
            : i % 3 === 1
              ? ['Asthma']
              : [],
        allergies:
          i % 4 === 0
            ? ['Penicillin']
            : i % 4 === 1
              ? ['Shellfish']
              : i % 4 === 2
                ? ['Peanuts']
                : [],
        medications:
          i % 5 === 0
            ? ['Metformin 500mg twice daily']
            : i % 5 === 1
              ? ['Lisinopril 10mg daily']
              : [],
        insuranceProvider: `Insurance Provider ${(i % 3) + 1}`,
        insurancePolicyNumber: `${Math.floor(Math.random() * 1000000)}`,
      });
      patients.push(await this.patientRepository.save(patient));
    }

    return patients;
  }

  private async createSchedules(doctors: Doctor[]): Promise<Schedule[]> {
    const schedules: Schedule[] = [];
    const workingDays = [
      'monday',
      'tuesday',
      'wednesday',
      'thursday',
      'friday',
    ];

    for (const doctor of doctors) {
      for (const dayOfWeek of workingDays) {
        // Morning schedule
        const morningSchedule = this.scheduleRepository.create({
          doctorId: doctor.id,
          tenantId: doctor.tenantId,
          dayOfWeek,
          startTime: '09:00',
          endTime: '12:00',
          isAvailableForBooking: true,
        });
        schedules.push(await this.scheduleRepository.save(morningSchedule));

        // Afternoon schedule
        const afternoonSchedule = this.scheduleRepository.create({
          doctorId: doctor.id,
          tenantId: doctor.tenantId,
          dayOfWeek,
          startTime: '14:00',
          endTime: '17:00',
          isAvailableForBooking: true,
        });
        schedules.push(await this.scheduleRepository.save(afternoonSchedule));
      }

      // Some doctors also work on Saturday mornings
      if (Math.random() > 0.5) {
        const saturdaySchedule = this.scheduleRepository.create({
          doctorId: doctor.id,
          tenantId: doctor.tenantId,
          dayOfWeek: 'saturday',
          startTime: '09:00',
          endTime: '13:00',
          isAvailableForBooking: true,
        });
        schedules.push(await this.scheduleRepository.save(saturdaySchedule));
      }
    }

    return schedules;
  }

  private async createAppointments(
    doctors: Doctor[],
    patients: Patient[],
  ): Promise<Appointment[]> {
    const appointments: Appointment[] = [];
    const statuses = [
      AppointmentStatus.SCHEDULED,
      AppointmentStatus.CONFIRMED,
      AppointmentStatus.COMPLETED,
      AppointmentStatus.CANCELLED,
    ];
    const types = ['CONSULTATION', 'FOLLOW_UP', 'EMERGENCY'];

    // Create appointments for the past 30 days and next 30 days
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 30);
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + 30);

    for (let i = 0; i < 200; i++) {
      // Create 200 appointments
      const doctor = doctors[Math.floor(Math.random() * doctors.length)];
      const patient = patients[Math.floor(Math.random() * patients.length)];

      // Ensure doctor and patient are from the same tenant
      const doctorUser = await this.userRepository.findOne({
        where: { id: doctor.userId },
      });
      const patientUser = await this.userRepository.findOne({
        where: { id: patient.userId },
      });

      if (
        !doctorUser ||
        !patientUser ||
        doctorUser.tenantId !== patientUser.tenantId
      ) {
        continue; // Skip if not from same tenant or users not found
      }

      // Random date between start and end date
      const appointmentDate = new Date(
        startDate.getTime() +
          Math.random() * (endDate.getTime() - startDate.getTime()),
      );

      // Random time during working hours
      const hours = Math.floor(Math.random() * 8) + 9; // 9 AM to 5 PM
      const minutes = Math.random() > 0.5 ? 0 : 30;
      const appointmentTime = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;

      // Determine status based on date
      let status;
      if (appointmentDate < new Date()) {
        status =
          Math.random() > 0.2
            ? AppointmentStatus.COMPLETED
            : AppointmentStatus.CANCELLED;
      } else {
        status =
          Math.random() > 0.3
            ? AppointmentStatus.CONFIRMED
            : AppointmentStatus.SCHEDULED;
      }

      // Calculate end time (assuming 30-minute appointments)
      const startHour = parseInt(appointmentTime.split(':')[0]);
      const startMinute = parseInt(appointmentTime.split(':')[1]);
      const endHour = startMinute >= 30 ? startHour + 1 : startHour;
      const endMinute =
        startMinute >= 30 ? (startMinute + 30) % 60 : startMinute + 30;
      const endTime = `${endHour.toString().padStart(2, '0')}:${endMinute.toString().padStart(2, '0')}`;

      const appointment = this.appointmentRepository.create({
        doctorId: doctor.userId,
        patientId: patient.userId,
        tenantId: doctorUser.tenantId,
        appointmentDate,
        startTime: appointmentTime,
        endTime,
        status,
        reason: types[Math.floor(Math.random() * types.length)],
        notes:
          status === AppointmentStatus.COMPLETED
            ? `Consultation completed. ${['Patient doing well', 'Follow-up recommended', 'Medication adjusted', 'Tests ordered'][Math.floor(Math.random() * 4)]}.`
            : status === AppointmentStatus.CANCELLED
              ? `Cancelled due to ${['patient illness', 'scheduling conflict', 'emergency', 'weather'][Math.floor(Math.random() * 4)]}.`
              : `${types[Math.floor(Math.random() * types.length)]} appointment scheduled.`,
      });

      try {
        appointments.push(await this.appointmentRepository.save(appointment));
      } catch (error) {
        // Skip if there's a conflict (duplicate appointment)
        continue;
      }
    }

    return appointments;
  }
}

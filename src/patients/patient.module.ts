import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PatientService } from './patient.service';
import { PatientController } from './patient.controller';
import { Patient, User, Appointment, Doctor } from '../entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Patient,
      User,
      Appointment,
      Doctor,
    ]),
  ],
  controllers: [PatientController],
  providers: [PatientService],
  exports: [PatientService],
})
export class PatientModule {}
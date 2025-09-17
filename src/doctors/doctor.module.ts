import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Doctor, User, Appointment, Schedule } from '../entities';
import { DoctorService } from './doctor.service';
import { DoctorController } from './doctor.controller';
import { CommonModule } from '../common/common.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Doctor, User, Appointment, Schedule]),
    CommonModule,
  ],
  controllers: [DoctorController],
  providers: [DoctorService],
  exports: [DoctorService],
})
export class DoctorModule {}
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminService } from './admin.service';
import { AdminController } from './admin.controller';
import {
  Tenant,
  User,
  Doctor,
  Patient,
  Appointment,
  Schedule,
} from '../entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Tenant,
      User,
      Doctor,
      Patient,
      Appointment,
      Schedule,
    ]),
  ],
  controllers: [AdminController],
  providers: [AdminService],
  exports: [AdminService],
})
export class AdminModule {}
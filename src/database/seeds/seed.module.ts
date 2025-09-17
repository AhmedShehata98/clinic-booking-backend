import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SeedService } from './seed.service';
import {
  Tenant,
  User,
  Doctor,
  Patient,
  Appointment,
  Schedule,
} from '../../entities';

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
  providers: [SeedService],
  exports: [SeedService],
})
export class SeedModule {}
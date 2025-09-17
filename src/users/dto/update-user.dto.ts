import { PartialType, OmitType } from '@nestjs/swagger';
import { CreateUserDto } from './create-user.dto';

export class UpdateUserDto extends PartialType(
  OmitType(CreateUserDto, ['password'] as const)
) {}

export class UpdateProfileDto extends PartialType(
  OmitType(CreateUserDto, ['password', 'role', 'email'] as const)
) {}
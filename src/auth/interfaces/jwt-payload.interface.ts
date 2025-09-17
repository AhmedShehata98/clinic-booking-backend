import { UserRole } from '../../common/enums/user-role.enum';

export interface JwtPayload {
  sub: string; // user id
  email: string;
  role: UserRole;
  tenantId: string;
  firstName: string;
  lastName: string;
  iat?: number;
  exp?: number;
}
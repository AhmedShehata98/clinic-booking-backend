import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-local';
import { AuthService } from '../auth.service';
import { User } from '../../entities';

@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy) {
  constructor(private authService: AuthService) {
    super({
      usernameField: 'email',
      passwordField: 'password',
      passReqToCallback: true,
    });
  }

  async validate(req: any, email: string, password: string): Promise<User> {
    // Extract tenant ID from request (could be from subdomain, header, or body)
    const tenantId = req.tenantId || req.body.tenantId || req.headers['x-tenant-id'];
    
    console.log('LocalStrategy validate called with:', { email, tenantId, reqTenantId: req.tenantId, headerTenantId: req.headers['x-tenant-id'] });
    
    if (!tenantId) {
      console.log('No tenant ID found in request');
      throw new UnauthorizedException('Tenant ID is required');
    }

    const user = await this.authService.validateUser(email, password, tenantId);
    
    if (!user) {
      console.log('User validation failed');
      throw new UnauthorizedException('Invalid credentials');
    }

    console.log('User validation successful');
    return user;
  }
}
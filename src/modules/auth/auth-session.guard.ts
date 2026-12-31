import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedUser } from './auth.repository.js';
import { AuthService, SESSION_COOKIE } from './auth.service.js';

export interface AuthenticatedRequest extends Request {
  authenticatedUser: AuthenticatedUser;
}

@Injectable()
export class AuthSessionGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = request.cookies?.[SESSION_COOKIE];
    if (!token) {
      throw new UnauthorizedException();
    }

    const session = await this.authService.getSession(token);
    if (!session) {
      throw new UnauthorizedException();
    }

    request.authenticatedUser = session.user;
    return true;
  }
}

import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { AUTH_REPOSITORY, PrismaAuthRepository } from './auth.repository.js';
import { AuthService } from './auth.service.js';
import { AuthSessionGuard } from './auth-session.guard.js';

@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthSessionGuard,
    PrismaAuthRepository,
    { provide: AUTH_REPOSITORY, useExisting: PrismaAuthRepository },
  ],
  exports: [AuthService, AuthSessionGuard],
})
export class AuthModule {}

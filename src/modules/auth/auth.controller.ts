import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AuthService, SESSION_COOKIE, SESSION_TTL_MS } from './auth.service.js';
import { AuthSessionGuard, type AuthenticatedRequest } from './auth-session.guard.js';
import { AuthLoginResponseDto } from './dto/auth-login-response.dto.js';
import { AuthUserDto } from './dto/auth-user.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';

function getSessionPreparationUrl(): string {
  const redirectUrl = process.env.FRONTEND_SESSION_REDIRECT_URL;
  if (!redirectUrl) {
    throw new Error('FRONTEND_SESSION_REDIRECT_URL doit être défini.');
  }

  const parsedUrl = new URL(redirectUrl);
  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    throw new Error('FRONTEND_SESSION_REDIRECT_URL doit utiliser HTTP ou HTTPS.');
  }

  return parsedUrl.toString();
}

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  path: '/api/v1',
};

@ApiTags('Authentication')
@Controller('api/v1/auth')
export class AuthController {
  private readonly sessionPreparationUrl = getSessionPreparationUrl();

  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Créer un compte patient et ouvrir une session' })
  @ApiCreatedResponse({ type: AuthLoginResponseDto })
  @ApiConflictResponse({ description: 'Numéro de téléphone déjà enregistré' })
  async register(
    @Body() payload: RegisterDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthLoginResponseDto> {
    const result = await this.authService.register(payload);
    response.cookie(SESSION_COOKIE, result.token, {
      ...cookieOptions,
      expires: result.expiresAt,
      maxAge: SESSION_TTL_MS,
    });
    return {
      user: result.user,
      redirectUrl: this.sessionPreparationUrl,
    };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Ouvrir une session avec le téléphone et le mot de passe' })
  @ApiOkResponse({ type: AuthLoginResponseDto })
  @ApiUnauthorizedResponse({ description: 'Identifiants invalides' })
  async login(
    @Body() credentials: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthLoginResponseDto> {
    const result = await this.authService.login(credentials);
    response.cookie(SESSION_COOKIE, result.token, {
      ...cookieOptions,
      expires: result.expiresAt,
      maxAge: SESSION_TTL_MS,
    });
    return {
      user: result.user,
      redirectUrl: this.sessionPreparationUrl,
    };
  }

  @Get('session')
  @UseGuards(AuthSessionGuard)
  @ApiCookieAuth('sessionCookie')
  @ApiOperation({ summary: 'Récupérer le compte de la session courante' })
  @ApiOkResponse({ type: AuthUserDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  getSession(@Req() request: AuthenticatedRequest): AuthUserDto {
    return request.authenticatedUser;
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Fermer la session courante' })
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response): Promise<void> {
    await this.authService.logout(request.cookies?.[SESSION_COOKIE]);
    response.clearCookie(SESSION_COOKIE, cookieOptions);
  }
}

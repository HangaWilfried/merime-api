import { Body, Controller, Get, Patch, Req, UseGuards } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  AuthSessionGuard,
  type AuthenticatedRequest,
} from '../auth/auth-session.guard.js';
import { UpdateMyProfileDto } from './dto/update-my-profile.dto.js';
import { UserProfileDto } from './dto/user-profile.dto.js';
import { UsersService } from './users.service.js';

@ApiTags('Users')
@Controller('api/v1/users/me')
@UseGuards(AuthSessionGuard)
@ApiCookieAuth('sessionCookie')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'Récupérer le profil du compte courant' })
  @ApiOkResponse({ type: UserProfileDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  getMyProfile(@Req() request: AuthenticatedRequest): Promise<UserProfileDto> {
    return this.usersService.getMyProfile(request.authenticatedUser.id);
  }

  @Patch()
  @ApiOperation({ summary: 'Modifier le profil du compte courant' })
  @ApiOkResponse({ type: UserProfileDto })
  @ApiBadRequestResponse({
    description: 'Les données du profil sont invalides',
  })
  @ApiConflictResponse({
    description: 'Le numéro de téléphone est déjà utilisé',
  })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  updateMyProfile(
    @Req() request: AuthenticatedRequest,
    @Body() update: UpdateMyProfileDto,
  ): Promise<UserProfileDto> {
    return this.usersService.updateMyProfile(
      request.authenticatedUser.id,
      update,
    );
  }
}

import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  AuthSessionGuard,
  type AuthenticatedRequest,
} from '../auth/auth-session.guard.js';
import {
  PresignedUserAvatarDto,
  PresignUserAvatarDto,
} from './dto/presign-user-avatar.dto.js';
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

  @Post('avatar/presign')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Générer une URL pré-signée S3 pour téléverser la photo de profil',
  })
  @ApiOkResponse({ type: PresignedUserAvatarDto })
  @ApiBadRequestResponse({
    description: 'Métadonnées de la photo invalides (taille, MIME ou nom)',
  })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  presignAvatarUpload(
    @Req() request: AuthenticatedRequest,
    @Body() payload: PresignUserAvatarDto,
  ): Promise<PresignedUserAvatarDto> {
    return this.usersService.presignAvatarUpload(
      request.authenticatedUser.id,
      payload,
    );
  }

  @Delete('avatar')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Supprimer la photo de profil du stockage S3 et de la base',
  })
  @ApiQuery({ name: 'storageKey', required: false, type: String })
  @ApiNoContentResponse({ description: 'Photo de profil supprimée' })
  @ApiForbiddenResponse({
    description: 'Clé de stockage de photo non autorisée pour cet utilisateur',
  })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  deleteAvatar(
    @Req() request: AuthenticatedRequest,
    @Query('storageKey') storageKey?: string,
  ): Promise<void> {
    return this.usersService.deleteAvatar(
      request.authenticatedUser.id,
      storageKey?.trim() || undefined,
    );
  }

  @Patch()
  @ApiOperation({ summary: 'Modifier le profil du compte courant' })
  @ApiOkResponse({ type: UserProfileDto })
  @ApiBadRequestResponse({
    description: 'Les données du profil sont invalides',
  })
  @ApiForbiddenResponse({
    description: 'Clé de stockage de photo non autorisée pour cet utilisateur',
  })
  @ApiConflictResponse({
    description: 'Le numéro de téléphone est déjà utilisé',
  })
  @ApiUnprocessableEntityResponse({
    description: 'La photo de profil S3 est absente ou invalide',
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

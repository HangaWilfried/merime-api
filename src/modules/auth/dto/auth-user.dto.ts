import { ApiProperty } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../auth.repository.js';

export class AuthUserDto implements AuthenticatedUser {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ example: '+237689001234' })
  phone!: string;

  @ApiProperty({ enum: ['USER', 'ADMIN'] })
  platformRole!: AuthenticatedUser['platformRole'];
}

import { ApiProperty } from '@nestjs/swagger';
import { AuthUserDto } from './auth-user.dto.js';

export class AuthLoginResponseDto {
  @ApiProperty({ type: AuthUserDto })
  user!: AuthUserDto;

  @ApiProperty({
    format: 'uri',
    example: 'http://localhost:5173/session/preparation',
  })
  redirectUrl!: string;
}

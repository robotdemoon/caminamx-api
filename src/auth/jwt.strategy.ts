import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Role } from '../common/roles.js';
import { UsersService } from '../users/users.service.js';

export interface JwtPayload { sub: string; role: Role }

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService, private readonly users: UsersService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }
  async validate(payload: JwtPayload) {
    const u = await this.users.findById(payload.sub);
    if (!u || !u.active) throw new UnauthorizedException();
    return { id: u.id as string, email: u.email, name: u.name, role: u.role };
  }
}

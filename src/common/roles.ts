import { CanActivate, ExecutionContext, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

export enum Role {
  Owner = 'owner',
  Sales = 'sales',
  Guide = 'guide',
  Accountant = 'accountant',
  DmcPartner = 'dmc_partner',
  It = 'it',
}

export const ROLES_KEY = 'roles';
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

/** Roles con permiso de edición de contenido (tours, blog, reseñas). */
export const CONTENT_EDITORS = [Role.Owner, Role.Sales, Role.It];

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(ctx: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [ctx.getHandler(), ctx.getClass()]);
    if (!required?.length) return true;
    const user = ctx.switchToHttp().getRequest<{ user?: { role: Role } }>().user;
    return !!user && required.includes(user.role);
  }
}

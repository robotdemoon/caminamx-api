import { BadRequestException, Body, ConflictException, Controller, Get, NotFoundException, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { isValidObjectId } from 'mongoose';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Role, Roles, RolesGuard } from '../common/roles.js';
import { CreateUserDto, UpdateUserDto } from './dto/user.dto.js';
import { UsersService } from './users.service.js';

/** Gestión de cuentas del equipo: solo el superadmin (tecnología, rol `it`). */
@ApiTags('users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.It)
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get() list() { return this.users.list(); }

  @Post()
  async create(@Body() dto: CreateUserDto) {
    try {
      const u = await this.users.create(dto);
      return { id: u.id as string, email: u.email, name: u.name, role: u.role, active: u.active };
    } catch (e) {
      if ((e as { code?: number }).code === 11000) throw new ConflictException('Ya existe una cuenta con ese correo');
      throw e;
    }
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateUserDto, @Req() req: { user: { id: string } }) {
    if (!isValidObjectId(id)) throw new NotFoundException('Usuario no encontrado');
    // Evita que el superadmin se quite el acceso (o los permisos) a sí mismo por accidente.
    if (id === req.user.id && (dto.active === false || (dto.role && dto.role !== Role.It))) {
      throw new BadRequestException('No puedes desactivarte ni cambiar tu propio rol');
    }
    const u = await this.users.update(id, dto);
    if (!u) throw new NotFoundException('Usuario no encontrado');
    return u;
  }
}

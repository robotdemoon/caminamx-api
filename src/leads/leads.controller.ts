import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Role, Roles, RolesGuard } from '../common/roles.js';
import { CreateLeadDto, UpdateLeadStatusDto } from './dto/lead.dto.js';
import { LeadsService } from './leads.service.js';

@ApiTags('leads')
@Controller('leads')
export class LeadsController {
  constructor(private readonly leads: LeadsService) {}

  /** Formulario público de la landing DMC. Rate-limit estricto contra spam. */
  @Post() @HttpCode(201) @Throttle({ default: { ttl: 60_000, limit: 5 } })
  create(@Body() dto: CreateLeadDto) { return this.leads.create(dto); }

  /** Sin el rol socio (dmc_partner): los leads no están ligados a una empresa y vería los datos de contacto de todas. */
  @Get() @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(Role.Owner, Role.Sales, Role.It)
  list(@Query('status') status?: string) { return this.leads.list(status); }

  @Patch(':id/status') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(Role.Owner, Role.Sales, Role.It)
  setStatus(@Param('id') id: string, @Body() dto: UpdateLeadStatusDto) { return this.leads.setStatus(id, dto); }
}

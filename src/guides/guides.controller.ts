import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Role, Roles, RolesGuard } from '../common/roles.js';
import { AssignmentsService } from './assignments.service.js';
import { AssignDto, CreateGuideDto, MyUnavailabilityDto, UpdateGuideDto } from './dto/guide.dto.js';
import { GuidesService } from './guides.service.js';

const STAFF = [Role.Owner, Role.Sales, Role.Accountant, Role.It];
const BANK = [Role.Owner, Role.Accountant, Role.It];

@ApiTags('guides')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller()
export class GuidesController {
  constructor(private readonly guides: GuidesService, private readonly assignments: AssignmentsService) {}

  /** «App del guía»: las próximas salidas del guía con sesión iniciada. */
  @Get('guides/me/runs') @Roles(Role.Guide, Role.Owner, Role.It)
  myRuns(@Req() req: { user: { email: string } }) {
    return this.assignments.myRuns(req.user.email);
  }

  @Get('guides/me') @Roles(Role.Guide, Role.Owner, Role.It)
  me(@Req() req: { user: { email: string } }) {
    return this.guides.me(req.user.email);
  }

  @Put('guides/me/unavailable') @HttpCode(200) @Roles(Role.Guide)
  setMyUnavailable(@Body() dto: MyUnavailabilityDto, @Req() req: { user: { email: string } }) {
    return this.guides.setMyUnavailable(req.user.email, dto.ranges);
  }

  @Get('guides') @Roles(...STAFF)
  list(@Req() req: { user: { role: Role } }) {
    return this.guides.list(BANK.includes(req.user.role));
  }

  @Post('guides') @Roles(Role.Owner, Role.It)
  create(@Body() dto: CreateGuideDto) {
    return this.guides.create(dto);
  }

  @Patch('guides/:code') @Roles(Role.Owner, Role.It)
  update(@Param('code') code: string, @Body() dto: UpdateGuideDto) {
    return this.guides.update(code, dto);
  }

  @Delete('guides/:code') @Roles(Role.Owner, Role.It)
  remove(@Param('code') code: string) {
    return this.guides.remove(code);
  }

  /** Asignaciones de guía por salida (tour + fecha). */
  @Get('assignments') @Roles(...STAFF)
  listAssignments(@Query('from') from?: string, @Query('to') to?: string) {
    return this.assignments.list(typeof from === 'string' ? from : undefined, typeof to === 'string' ? to : undefined);
  }

  @Put('assignments') @HttpCode(200) @Roles(Role.Owner, Role.Sales, Role.It)
  assign(@Body() dto: AssignDto, @Req() req: { user: { id: string } }) {
    return this.assignments.set(dto, req.user.id);
  }
}

import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CONTENT_EDITORS, Roles, RolesGuard } from '../common/roles.js';
import { CreateTourDto, UpdateTourDto } from './dto/tour.dto.js';
import { ToursService } from './tours.service.js';

@ApiTags('tours')
@Controller('tours')
export class ToursController {
  constructor(private readonly tours: ToursService) {}

  // ----- público -----
  @Get() list() { return this.tours.listPublic(); }

  // ----- admin (antes de :slug para no chocar) -----
  @Get('admin/all') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(...CONTENT_EDITORS)
  listAll() { return this.tours.listAll(); }

  @Get(':slug') get(@Param('slug') slug: string) { return this.tours.getBySlug(slug); }

  @Post() @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(...CONTENT_EDITORS)
  create(@Body() dto: CreateTourDto) { return this.tours.create(dto); }

  @Patch(':slug') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(...CONTENT_EDITORS)
  update(@Param('slug') slug: string, @Body() dto: UpdateTourDto) { return this.tours.update(slug, dto); }

  @Delete(':slug') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(...CONTENT_EDITORS)
  remove(@Param('slug') slug: string) { return this.tours.remove(slug); }
}

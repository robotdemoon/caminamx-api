import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CONTENT_EDITORS, Roles, RolesGuard } from '../common/roles.js';
import { CreateReviewDto, UpdateReviewDto } from './dto/review.dto.js';
import { ReviewsService } from './reviews.service.js';

@ApiTags('reviews')
@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get() list(@Query('tour') tour?: string) { return this.reviews.listPublic(tour); }

  @Get('admin/all') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(...CONTENT_EDITORS)
  listAll() { return this.reviews.listAll(); }

  @Post() @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(...CONTENT_EDITORS)
  create(@Body() dto: CreateReviewDto) { return this.reviews.create(dto); }

  @Patch(':id') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(...CONTENT_EDITORS)
  update(@Param('id') id: string, @Body() dto: UpdateReviewDto) { return this.reviews.update(id, dto); }

  @Delete(':id') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(...CONTENT_EDITORS)
  remove(@Param('id') id: string) { return this.reviews.remove(id); }
}

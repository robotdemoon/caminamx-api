import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CONTENT_EDITORS, Roles, RolesGuard } from '../common/roles.js';
import { CreatePostDto, UpdatePostDto } from './dto/post.dto.js';
import { PostsService } from './posts.service.js';

@ApiTags('posts')
@Controller('posts')
export class PostsController {
  constructor(private readonly posts: PostsService) {}

  @Get() list(@Query('category') category?: string) { return this.posts.listPublic(category); }

  @Get('admin/all') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(...CONTENT_EDITORS)
  listAll() { return this.posts.listAll(); }

  @Get('admin/:slug') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(...CONTENT_EDITORS)
  getAdmin(@Param('slug') slug: string) { return this.posts.getAdmin(slug); }

  @Get(':slug') get(@Param('slug') slug: string) { return this.posts.getBySlug(slug); }

  @Post() @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(...CONTENT_EDITORS)
  create(@Body() dto: CreatePostDto) { return this.posts.create(dto); }

  @Patch(':slug') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(...CONTENT_EDITORS)
  update(@Param('slug') slug: string, @Body() dto: UpdatePostDto) { return this.posts.update(slug, dto); }

  @Delete(':slug') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(...CONTENT_EDITORS)
  remove(@Param('slug') slug: string) { return this.posts.remove(slug); }
}

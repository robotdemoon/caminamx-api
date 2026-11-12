import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SiteContent, SiteContentSchema } from './site-content.schema.js';
import { SiteContentController } from './site-content.controller.js';
import { SiteContentService } from './site-content.service.js';

@Module({
  imports: [MongooseModule.forFeature([{ name: SiteContent.name, schema: SiteContentSchema }])],
  controllers: [SiteContentController],
  providers: [SiteContentService],
  exports: [SiteContentService],
})
export class SiteContentModule {}

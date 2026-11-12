import { SiteContentModule } from '../site-content/site-content.module.js';
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Guide, GuideSchema } from '../guides/guide.schema.js';
import { Post, PostSchema } from '../posts/post.schema.js';
import { Review, ReviewSchema } from '../reviews/review.schema.js';
import { Tour, TourSchema } from '../tours/tour.schema.js';
import { UsersModule } from '../users/users.module.js';
import { SeedService } from './seed.service.js';

@Module({
  imports: [
    UsersModule,
    SiteContentModule,
    MongooseModule.forFeature([
      { name: Tour.name, schema: TourSchema },
      { name: Post.name, schema: PostSchema },
      { name: Review.name, schema: ReviewSchema },
      { name: Guide.name, schema: GuideSchema },
    ]),
  ],
  providers: [SeedService],
  exports: [SeedService],
})
export class SeedModule {}

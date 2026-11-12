import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Role } from '../common/roles.js';
import { Post } from '../posts/post.schema.js';
import { Review } from '../reviews/review.schema.js';
import { Tour } from '../tours/tour.schema.js';
import { UsersService } from '../users/users.service.js';
import { SiteContentService } from '../site-content/site-content.service.js';
import { faqsSeed } from './faqs.seed.js';
import { Guide } from '../guides/guide.schema.js';
import { guides, legacyPostSlugs, posts, reviews, tours } from './seed.data.js';

@Injectable()
export class SeedService {
  private readonly logger = new Logger(SeedService.name);
  constructor(
    private readonly config: ConfigService,
    private readonly users: UsersService,
    private readonly siteContent: SiteContentService,
    @InjectModel(Tour.name) private readonly tourModel: Model<Tour>,
    @InjectModel(Post.name) private readonly postModel: Model<Post>,
    @InjectModel(Review.name) private readonly reviewModel: Model<Review>,
    @InjectModel(Guide.name) private readonly guideModel: Model<Guide>,
  ) {}

  /** Idempotente: upsert por slug; las reseñas solo se cargan si la colección está vacía. */
  async run() {
    for (const t of tours) await this.tourModel.updateOne({ slug: t.slug }, { $set: t }, { upsert: true });
    for (const p of posts) await this.postModel.updateOne({ slug: p.slug }, { $setOnInsert: p }, { upsert: true });
    await this.postModel.updateMany({ slug: { $in: legacyPostSlugs } }, { $set: { published: false } });
    // Los guías solo se crean si no existen (no pisa lo que ya editaste en Camina OS)
    for (const g of guides) await this.guideModel.updateOne({ code: g.code }, { $setOnInsert: g }, { upsert: true });
    await this.siteContent.seed('faqs', faqsSeed);
    if ((await this.reviewModel.countDocuments()) === 0) await this.reviewModel.insertMany(reviews as never);

    const email = this.config.get<string>('SEED_ADMIN_EMAIL');
    const password = this.config.get<string>('SEED_ADMIN_PASSWORD');
    if (email && password && !(await this.users.findByEmailWithHash(email))) {
      await this.users.create({ email, password, name: 'Admin', role: Role.Owner });
      this.logger.log(`Usuario owner creado: ${email}`);
    }
    this.logger.log(`Seed listo: ${tours.length} tours, ${posts.length} posts`);
  }
}

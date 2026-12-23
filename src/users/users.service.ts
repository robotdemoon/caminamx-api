import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import bcrypt from 'bcryptjs';
import { Model } from 'mongoose';
import { Role } from '../common/roles.js';
import { User, UserDocument } from './user.schema.js';

@Injectable()
export class UsersService implements OnApplicationBootstrap {
  private readonly logger = new Logger(UsersService.name);
  constructor(
    @InjectModel(User.name) private readonly model: Model<User>,
    private readonly config: ConfigService,
  ) {}

  /**
   * Primera cuenta de superadmin: desde la aplicación solo un superadmin puede crear usuarios. Se crea al arrancar
   * si están SEED_SUPERADMIN_EMAIL y SEED_SUPERADMIN_PASSWORD y ese correo aún no existe (no toca cuentas existentes).
   */
  async onApplicationBootstrap() {
    const email = this.config.get<string>('SEED_SUPERADMIN_EMAIL');
    const password = this.config.get<string>('SEED_SUPERADMIN_PASSWORD');
    if (!email || !password || (await this.findByEmailWithHash(email))) return;
    await this.create({ email, password, name: 'Tecnología', role: Role.It });
    this.logger.log('Cuenta de superadmin creada');
  }

  findByEmailWithHash(email: string) {
    return this.model.findOne({ email: email.toLowerCase() }).select('+passwordHash').exec();
  }
  findById(id: string) {
    return this.model.findById(id).exec();
  }
  list() {
    return this.model.find().sort({ createdAt: -1 }).exec();
  }
  async update(id: string, dto: { name?: string; role?: Role; active?: boolean; password?: string }) {
    const { password, ...rest } = dto;
    const patch: Record<string, unknown> = { ...rest };
    if (password) patch.passwordHash = await bcrypt.hash(password, 12);
    return this.model.findByIdAndUpdate(id, patch, { new: true }).lean().exec();
  }
  async create(data: { email: string; password: string; name: string; role: Role }): Promise<UserDocument> {
    const passwordHash = await bcrypt.hash(data.password, 12);
    return this.model.create({ email: data.email, name: data.name, role: data.role, passwordHash });
  }
}

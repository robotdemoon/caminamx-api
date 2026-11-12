import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import bcrypt from 'bcryptjs';
import { Model } from 'mongoose';
import { Role } from '../common/roles.js';
import { User, UserDocument } from './user.schema.js';

@Injectable()
export class UsersService {
  constructor(@InjectModel(User.name) private readonly model: Model<User>) {}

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

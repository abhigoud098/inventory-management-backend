import { phoneNumber } from '../common/utils/phone.util';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { paginate } from '../common/utils/paginate';
import { AppException } from '../common/app.exception';
import { ErrorCode } from '../common/error-codes.enum';
import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { compare, hash, truncates } from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma';
import { RegisterDto, LoginDto, ResetDto, StaffLoginDto } from './dto/auth.dto';

const contact = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  createdAt: true,
};
const invalid = () =>
  new AppException(ErrorCode.INVALID_CREDENTIALS, 'Invalid credentials', 401);
function hashPassword(value: string) {
  if (truncates(value))
    throw new BadRequestException('Password exceeds 72 bytes');
  return hash(value, 12);
}
@Injectable()
export class ShopAuthService {
  constructor(private readonly db: PrismaService) {}
  private lookup(identifier: string) {
    const key = identifier.trim();
    if (key.includes('@'))
      return this.db.shopUser.findUnique({
        where: { email: key.toLowerCase() },
        select: { ...contact, password: true, updatedAt: true },
      });
    const digits = key.replace(/\D/g, '');
    if (!digits) throw invalid();
    return this.db.shopUser.findFirst({
      where: { phone: { in: [key, digits, '+' + digits, '+91' + digits] } },
      select: { ...contact, password: true, updatedAt: true },
    });
  }
  async findUserByContact(email?: string, phone?: string) {
    if (!email && !phone)
      throw new BadRequestException('Email or phone required');
    return this.db.shopUser.findUnique({
      where: email ? { email: email.trim().toLowerCase() } : { phone: phone! },
      select: contact,
    });
  }
  listStaff({ page, limit }: PaginationQueryDto) {
    return paginate(this.db.staff, {
      page,
      limit,
      select: { ...contact, avatar: true, active: true },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
  }
  async login({ identifier, password }: LoginDto) {
    const account = await this.lookup(identifier);
    if (!account || truncates(password)) throw invalid();
    const { password: hash, ...user } = account;
    if (!(await compare(password, hash))) throw invalid();
    return user;
  }
  async staffLogin({ staffId, pin }: StaffLoginDto) {
    const staff = await this.db.staff.findUnique({
      where: { id: staffId },
      select: {
        ...contact,
        avatar: true,
        active: true,
        pin: true,
        updatedAt: true,
      },
    });
    if (!staff?.active) throw invalid();
    const { pin: hash, ...user } = staff;
    if (!(await compare(pin, hash))) throw invalid();
    return user;
  }
  async reset({ identifier, pin, newPassword }: ResetDto) {
    const user = await this.lookup(identifier);
    if (!user || user.role !== 'OWNER') throw invalid();
    const staff = await this.db.staff.findFirst({
      where: {
        role: 'OWNER',
        active: true,
        OR: [
          ...(user.email ? [{ email: user.email }] : []),
          ...(user.phone ? [{ phone: user.phone }] : []),
        ],
      },
    });
    if (!staff || !(await compare(pin, staff.pin))) throw invalid();
    await this.db.shopUser.update({
      where: { id: user.id },
      data: { password: await hashPassword(newPassword) },
    });
  }
  async register(input: RegisterDto) {
    const phone = phoneNumber(input.phone, input.countryCode || '+91');
    const name = input.name.trim(),
      email = input.email,
      shopName = input.shopName.trim();
    const [password, pin] = await Promise.all([
      hashPassword(input.password),
      hash(input.pin, 12),
    ]);
    return this.db.$transaction(async (tx) => {
      if ((await tx.shopUser.count()) || (await tx.businessSetting.count()))
        throw new ConflictException('Shop already registered');
      const user = await tx.shopUser.create({
        data: { name, email, phone, password, role: 'OWNER' },
        select: { ...contact, updatedAt: true },
      });
      const store = await tx.store.create({
        data: {
          id: 'store_' + Date.now(),
          name: input.storeName?.trim() || shopName + ' Main Store',
          code: 'STR-' + randomUUID().slice(0, 8),
          ownerId: user.id,
          isDefault: true,
        },
      });
      const settings = await tx.businessSetting.create({
        data: {
          id: 'default',
          shopName,
          ownerName: name,
          email,
          phone,
          activeStoreId: store.id,
          tagline: input.tagline?.trim() || 'Retail & Inventory Management',
          gstin: input.gstin,
          address: input.address?.trim() || null,
          currency: input.currency || '₹',
          currencyCode: input.currencyCode || 'INR',
          invoicePrefix: input.invoicePrefix?.trim() || 'INV-',
        },
      });
      await tx.staff.create({
        data: {
          id: 'staff_' + user.id,
          name,
          email,
          phone,
          role: 'OWNER',
          pin,
          avatar: '👑',
        },
      });
      return { user, store, settings };
    });
  }
}

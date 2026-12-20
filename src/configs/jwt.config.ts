import { registerAs } from '@nestjs/config';
import { StringValue } from 'ms';

export const jwtConfigFactory = registerAs('jwt', () => ({
  secret: process.env.JWT_SECRET,
  shop: {
    access: process.env.SHOP_JWT_SECRET,
    refresh: process.env.JWT_REFRESH_SECRET,
  },
  signOptions: { expiresIn: '24h' as StringValue },
}));

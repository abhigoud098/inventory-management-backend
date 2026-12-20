import { ProductsModule } from '../products';
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from '../prisma';
import { RedisModule } from '../redis';
import { ShopService } from './shop.service';
import { ShopController } from './shop.controller';
import { ShopAuthController } from './shop-auth.controller';
import { ShopAuthService } from './shop-auth.service';
import { Sessions } from './session.service';
@Module({
  imports: [ProductsModule, PrismaModule, RedisModule, JwtModule.register({})],
  controllers: [ShopController, ShopAuthController],
  providers: [ShopService, ShopAuthService, Sessions],
})
export class ShopModule {}

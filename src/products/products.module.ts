import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma';
import { RedisModule } from '../redis';
import { JwtModule } from '@nestjs/jwt';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';
@Module({
  imports: [PrismaModule, RedisModule, JwtModule.register({})],
  controllers: [ProductsController],
  providers: [ProductsService],
})
export class ProductsModule {}

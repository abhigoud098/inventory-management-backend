import { ApiTags, ApiSecurity } from '@nestjs/swagger';
import {
  Body,
  Controller,
  HttpCode,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { RegisterDto, LoginDto, ResetDto, StaffLoginDto } from './dto/auth.dto';
import { ShopAuthService } from './shop-auth.service';
import { Sessions, ShopOriginGuard } from './session.service';

@ApiTags('Shop auth')
@Controller('shop/auth')
@UseGuards(ShopOriginGuard)
export class ShopAuthController {
  constructor(
    private readonly auth: ShopAuthService,
    private readonly sessions: Sessions,
  ) {}
  @Post('register') async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.sessions.limit(req);
    const result = await this.auth.register(dto);
    await this.sessions.issue(res, result.user, 'shopUser');
    return result;
  }
  @Post('login') @HttpCode(200) async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.sessions.limit(req);
    const user = await this.auth.login(dto);
    await this.sessions.issue(res, user, 'shopUser');
    return { user };
  }
  @Post('staff-pin') @HttpCode(200) async staff(
    @Body() dto: StaffLoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.sessions.limit(req);
    const staff = await this.auth.staffLogin(dto);
    await this.sessions.issue(res, staff, 'staff');
    return { staff };
  }
  @Post('reset-password') @HttpCode(200) async reset(
    @Body() dto: ResetDto,
    @Req() req: Request,
  ) {
    await this.sessions.limit(req);
    await this.auth.reset(dto);
    return;
  }
  @ApiSecurity({ shopRefresh: [], shop: [] })
  @Post('refresh')
  @HttpCode(200)
  refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.sessions.refresh(req, res);
  }
  @ApiSecurity({ shopRefresh: [], shop: [] })
  @ApiSecurity({ shopAccess: [], shop: [] })
  @Post('logout')
  @HttpCode(200)
  logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.sessions.logout(req, res);
  }
}

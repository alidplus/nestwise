import { Body, Controller, Post } from '@nestjs/common';
import { Public } from '../../shared/public.decorator';
import { LoginService } from '../application/login.service';
import { RegisterUserService } from '../application/register-user.service';
import { LoginDto } from '../application/dto/login.dto';
import { RegisterUserDto } from '../application/dto/register-user.dto';

@Controller('identity')
export class IdentityController {
  constructor(
    private readonly registration: RegisterUserService,
    private readonly loginService: LoginService,
  ) {}

  @Public()
  @Post('register')
  register(@Body() dto: RegisterUserDto) {
    return this.registration.register(dto);
  }

  @Public()
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.loginService.login(dto);
  }
}

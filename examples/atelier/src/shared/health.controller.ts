import { Controller, Get } from '@nestjs/common';
import { Public } from './public.decorator';

interface HealthResponse {
  status: 'ok';
}

@Controller('health')
export class HealthController {
  @Public()
  @Get()
  health(): HealthResponse {
    return { status: 'ok' };
  }
}

import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  // Health check endpoint
  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  // Health check endpoint (useful when global prefix is `/api`)
  @Get('api')
  getApiHello(): string {
    return this.appService.getHello();
  }
}

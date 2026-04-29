import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  // Returns server status message
  getHello(): string {
    return 'Server running!';
  }
}

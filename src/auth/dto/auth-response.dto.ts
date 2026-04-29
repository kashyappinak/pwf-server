export class AuthResponseDto {
  access_token: string;
  user: {
    id: string;
    email: string;
    name: string;
    tenantId: string;
    roles: string[];
  };
}

/**
 * Authentication and Authorization Interfaces
 */

export interface JwtPayload {
  sub: string;
  email: string;
  tenantId: string;
  roles: string[];
}

export interface UserPayload {
  id: string;
  email: string;
  name: string;
  tenantId: string;
  roles: string[];
}

export interface AuthResponse {
  accessToken: string;
  user: {
    id: string;
    email: string;
    name: string;
    tenantId: string;
    roles: string[];
  };
}

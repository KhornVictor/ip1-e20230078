import type { Request } from 'express';
import type { UserRole } from '../enums/domain.enums';

export interface JwtUserPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
  pipelineTrace?: string[];
}

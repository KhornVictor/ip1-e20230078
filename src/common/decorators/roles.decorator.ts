import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '../enums/domain.enums';

export const ROLES_KEY = 'roles';

/** Restricts a controller or route handler to the specified user roles. */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

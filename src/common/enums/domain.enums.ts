export enum UserRole {
  USER = 'USER',
  MEMBER = 'MEMBER',
  ADMIN = 'ADMIN',
}

export const ALL_AUTHENTICATED_ROLES: UserRole[] = [
  UserRole.USER,
  UserRole.MEMBER,
  UserRole.ADMIN,
];

export const MEMBER_ROLES: UserRole[] = [UserRole.MEMBER, UserRole.ADMIN];

export const ADMIN_ROLES: UserRole[] = [UserRole.ADMIN];

export enum Difficulty {
  EASY = 'EASY',
  MEDIUM = 'MEDIUM',
  HARD = 'HARD',
}

export enum RecipeStatus {
  PUBLISHED = 'PUBLISHED',
  HIDDEN = 'HIDDEN',
}

export enum ReportStatus {
  PENDING = 'PENDING',
  RESOLVED = 'RESOLVED',
  DISMISSED = 'DISMISSED',
}

export enum FileCategory {
  USERS = 'users',
  FOODS = 'foods',
}

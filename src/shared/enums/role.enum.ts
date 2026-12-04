export enum RoleType {
  ADMIN = 'ADMIN',
  MEMBER = 'MEMBER',
  USER = 'USER',
}

export const AuthUserOnly = [RoleType.USER, RoleType.MEMBER, RoleType.ADMIN]
export const AuthMember = [RoleType.MEMBER, RoleType.ADMIN]
export const AuthAdmin = [RoleType.ADMIN]

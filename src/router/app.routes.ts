import type { RouteRecordRaw } from 'vue-router'
import { AdminRoutes } from './children/admin.routes'
import { MemberRoutes } from './children/member.routes'
import { PublicRoutes } from './children/public.routes'
import { UserRoutes } from './children/user.routes'

export const AppRoutes: RouteRecordRaw[] = [
  ...PublicRoutes,
  ...UserRoutes,
  ...MemberRoutes,
  ...AdminRoutes,
]

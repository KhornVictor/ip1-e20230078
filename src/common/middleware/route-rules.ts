import {
  APP_ROLE_ROUTE_POLICIES,
  type RoleRoutePolicy,
} from '../../app.routes';

/** Normalizes request URL path by stripping query strings and trailing slashes. */
export function normalizeRequestPath(rawUrl: string): string {
  const pathOnly = rawUrl.split('?')[0] ?? '/';
  if (pathOnly.length > 1 && pathOnly.endsWith('/')) {
    return pathOnly.slice(0, -1);
  }
  return pathOnly || '/';
}

/** Resolves the role security policy matching the incoming request path. */
export function findRoleRoutePolicy(
  rawUrl: string,
): RoleRoutePolicy | undefined {
  const normalizedPath = normalizeRequestPath(rawUrl);
  return APP_ROLE_ROUTE_POLICIES.find((policy) =>
    policy.pattern.test(normalizedPath),
  );
}

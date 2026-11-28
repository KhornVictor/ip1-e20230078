import { registerAs, ConfigType } from '@nestjs/config';

const jwtConfig = registerAs('jwt', () => {
  const secret =
    process.env.JWT_SECRET?.trim() || 'cookshare-dev-secret-change-in-prod';
  const expiresIn = process.env.JWT_EXPIRES_IN?.trim() || '15m';
  const parsedRefreshDays = Number(process.env.REFRESH_TOKEN_EXPIRES_DAYS);
  const refreshExpiresDays =
    Number.isFinite(parsedRefreshDays) && parsedRefreshDays > 0
      ? parsedRefreshDays
      : 7;
  const cookieSecure =
    process.env.COOKIE_SECURE !== undefined
      ? process.env.COOKIE_SECURE === 'true'
      : process.env.NODE_ENV === 'production';

  return {
    secret,
    expiresIn,
    refreshExpiresDays,
    cookieSecure,
  };
});

export default jwtConfig;
export type JwtConfig = ConfigType<typeof jwtConfig>;

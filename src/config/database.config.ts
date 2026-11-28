import { registerAs, ConfigType } from '@nestjs/config';

const databaseConfig = registerAs('database', () => {
  const parsedPort = parseInt(process.env.DB_PORT ?? '', 10);

  return {
    dialect: 'postgres' as const,
    host: process.env.DB_HOST ?? 'localhost',
    port: Number.isNaN(parsedPort) ? 5432 : parsedPort,
    username: process.env.DB_USERNAME ?? 'victor',
    password: process.env.DB_PASSWORD ?? '081323442',
    database: process.env.DB_DATABASE ?? 'cookshare',

    autoLoadModels: true,
    synchronize: process.env.NODE_ENV !== 'production',
    logging: process.env.NODE_ENV === 'development',
  };
});

export default databaseConfig;
export type DatabaseConfig = ConfigType<typeof databaseConfig>;

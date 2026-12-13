import {
  Global,
  Inject,
  Logger,
  Module,
  type OnModuleInit,
} from '@nestjs/common';
import { ConfigModule, type ConfigType } from '@nestjs/config';
import { SequelizeModule } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import databaseConfig from '../../config/database.config';
import { SEQUELIZE_MODELS } from './models';
import { ensureDatabaseSchemaReady } from './schema-upgrade';
import { SeedService } from './seed.service';

const sequelizeLogger = new Logger('Sequelize');

@Global()
@Module({
  imports: [
    ConfigModule.forFeature(databaseConfig),
    SequelizeModule.forRootAsync({
      imports: [ConfigModule.forFeature(databaseConfig)],
      inject: [databaseConfig.KEY],
      useFactory: (dbConfig: ConfigType<typeof databaseConfig>) => ({
        dialect: dbConfig.dialect,
        host: dbConfig.host,
        port: dbConfig.port,
        username: dbConfig.username,
        password: dbConfig.password,
        database: dbConfig.database,
        autoLoadModels: dbConfig.autoLoadModels,
        // Upgraded and synced in onModuleInit via ensureDatabaseSchemaReady so
        // ALTER TABLE upgrades run before Sequelize index synchronization.
        synchronize: false,
        logging: dbConfig.logging
          ? (sql: string) => sequelizeLogger.debug(sql)
          : false,
        models: SEQUELIZE_MODELS,
      }),
    }),
    SequelizeModule.forFeature(SEQUELIZE_MODELS),
  ],
  providers: [SeedService],
  exports: [SequelizeModule, SeedService],
})
export class DatabaseModule implements OnModuleInit {
  constructor(
    private readonly sequelize: Sequelize,
    @Inject(databaseConfig.KEY)
    private readonly dbConfig: ConfigType<typeof databaseConfig>,
  ) {}

  async onModuleInit(): Promise<void> {
    await ensureDatabaseSchemaReady(this.sequelize, this.dbConfig.synchronize);
  }
}

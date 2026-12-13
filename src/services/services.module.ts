import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigType } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import jwtConfig from '../config/jwt.config';
import { AuthService } from './auth.service';
import { CategoriesService } from './categories.service';
import { FavoritesService } from './favorites.service';
import { FilesService } from './files.service';
import { FollowsService } from './follows.service';
import { RecipesService } from './recipes.service';
import { ReportsService } from './reports.service';
import { ReviewsService } from './reviews.service';
import { SharedDataService } from './shared-data.service';
import { TagsService } from './tags.service';
import { UsersService } from './users.service';

type JwtExpiresIn = `${number}${'d' | 'h' | 'm' | 's'}` | number;

const ALL_SERVICES = [
  SharedDataService,
  AuthService,
  UsersService,
  CategoriesService,
  TagsService,
  RecipesService,
  ReviewsService,
  FavoritesService,
  FollowsService,
  ReportsService,
  FilesService,
];

@Global()
@Module({
  imports: [
    ConfigModule.forFeature(jwtConfig),
    JwtModule.registerAsync({
      imports: [ConfigModule.forFeature(jwtConfig)],
      inject: [jwtConfig.KEY],
      useFactory: (config: ConfigType<typeof jwtConfig>) => ({
        secret: config.secret,
        signOptions: {
          expiresIn: config.expiresIn as JwtExpiresIn,
        },
      }),
    }),
  ],
  providers: ALL_SERVICES,
  exports: [...ALL_SERVICES, JwtModule],
})
export class ServicesModule {}

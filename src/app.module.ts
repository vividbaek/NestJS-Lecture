import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import * as Joi from 'joi';
import { Movie } from './movie/entity/movie.entity';
import { MovieModule } from './movie/movie.module';
import { MovieDetail } from './movie/entity/movie-detail.entity';
import { DirectorModule } from './director/director.module';
import { Director } from './director/entity/director.entity';
import { GenreModule } from './genre/genre.module';
import { Genre } from './genre/entities/genre.entity';
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true, //어떤 모듈에서도 ConfigModule에 등록된 환경변수 사용 가능
      validationSchema: Joi.object({
        ENV: Joi.string().valid('dev', 'prod').required(),
        DB_TYPE: Joi.string().valid('postgres').required(),
        DB_HOST: Joi.string().required(),
        DB_PORT: Joi.number().required(),
        DB_USERNAME: Joi.string().required(),
        DB_PASSWORD: Joi.string().required(),
        DB_DATABASE: Joi.string().required(),
      }),
    }),
    TypeOrmModule.forRootAsync({
      useFactory: (configService: ConfigService) => ({
        type: configService.get<string>('DB_TYPE') as 'postgres',
        host: configService.get<string>('DB_HOST'),
        port: configService.get<number>('DB_PORT'),
        username: configService.get<string>('DB_USERNAME'),
        password: configService.get<string>('DB_PASSWORD'),
        database: configService.get<string>('DB_DATABASE'),
        entities: [Movie, MovieDetail, Director, Genre],
        synchronize: true,
      }),
      inject: [ConfigService], // useFactory에서 configService를 사용하려면 Inject에 넣어줘야함.
    }), //비동기여야 하는 이유는 Config모듈 데이터를 다 받고 진행하기 때문
    // TypeOrmModule.forRoot({
    //   type: process.env.DB_TYPE as 'postgres',
    //   host: process.env.DB_HOST,
    //   port: parseInt(process.env.DB_PORT || '5555', 10),
    //   username: process.env.DB_USERNAME,
    //   password: process.env.DB_PASSWORD,
    //   database: process.env.DB_DATABASE,
    //   entities: [],
    //   synchronize: true, //개발할때만 true, 실제에서는 false -> 자동으로 코드에 맞게 싱크하는거(이러면 prod 날아감)
    // }),
    MovieModule,
    DirectorModule,
    GenreModule,
  ], // 또 다른 모듈 불러올 때 사용
  exports: [], // 따른 모듈에서 Appmodule을 불러오면 이걸 사용할 수 있음.
})
export class AppModule {}

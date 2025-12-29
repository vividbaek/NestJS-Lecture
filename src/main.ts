/* eslint-disable @typescript-eslint/no-floating-promises */
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: false, // 기본은 false(정의되지 않은 값들은 처리 안함)
      //  // true로 넣으면 정의되지 않은 값이어도 값이 추가 가능
      forbidNonWhitelisted: true, //정의되지 않은 값이 들어오면 에러가 발생함
    }),
  ); // class validator 설정
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();

import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(cookieParser());
  const configuredOrigins = process.env.FRONTEND_ORIGINS ?? process.env.FRONTEND_ORIGIN;
  const allowedOrigins = configuredOrigins
    ?.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (!allowedOrigins?.length) {
    throw new Error('FRONTEND_ORIGINS doit contenir au moins une origine autorisée.');
  }
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );

  const config = new DocumentBuilder()
    .setTitle('Merime API')
    .setDescription('Contrats REST de l’API Merime')
    .setVersion('1.0')
    .addCookieAuth('merime_session', { type: 'apiKey', in: 'cookie' }, 'sessionCookie')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/v1/docs', app, document, {
    jsonDocumentUrl: 'api/v1/openapi.json',
  });

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();

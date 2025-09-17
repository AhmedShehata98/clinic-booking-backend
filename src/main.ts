import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Enable CORS
  app.enableCors({
    origin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:3000'],
    credentials: true,
  });

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Swagger documentation
  const config = new DocumentBuilder()
    .setTitle('Clinic Booking System API')
    .setDescription(`
      A comprehensive multi-tenant clinic booking system built with NestJS.
      
      ## Features
      - Multi-tenant architecture with subdomain-based isolation
      - Role-based access control (Admin, Doctor, Patient)
      - JWT authentication with tenant context
      - Complete appointment booking flow with conflict checking
      - Doctor scheduling and availability management
      - Patient management and medical history
      - Admin dashboard with analytics
      
      ## Authentication
      Most endpoints require authentication. Use the /auth/login endpoint to get a JWT token,
      then include it in the Authorization header as 'Bearer <token>'.
      
      ## Multi-tenant Usage
      The system supports multiple clinic tenants. Each tenant is identified by subdomain
      (e.g., clinic1.yourdomain.com). The tenant context is automatically extracted from
      the request and used to filter all data operations.
    `)
    .setVersion('1.0')
    .setContact('Support', 'https://example.com/support', 'support@example.com')
    .setLicense('MIT', 'https://opensource.org/licenses/MIT')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'JWT',
        description: 'Enter JWT token',
        in: 'header',
      },
      'JWT-auth',
    )
    .addTag('Authentication', 'User authentication and authorization')
    .addTag('Tenants', 'Multi-tenant clinic management')
    .addTag('Users', 'User management and profiles')
    .addTag('Doctors', 'Doctor profiles and scheduling')
    .addTag('Patients', 'Patient management and medical records')
    .addTag('Appointments', 'Appointment booking and management')
    .addTag('Admin', 'Administrative functions and analytics')
    .addServer('http://localhost:3000', 'Development server')
    .addServer('https://api.yourdomain.com', 'Production server')
    .build();
  
  const document = SwaggerModule.createDocument(app, config, {
    operationIdFactory: (controllerKey: string, methodKey: string) => methodKey,
  });
  
  SwaggerModule.setup('api', app, document, {
    customSiteTitle: 'Clinic Booking API Documentation',
    customfavIcon: '/favicon.ico',
    customCss: `
      .topbar-wrapper .link { content: url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHBhdGggZD0iTTEyIDJMMTMuMDkgOC4yNkwyMCA5TDEzLjA5IDE1Ljc0TDEyIDIyTDEwLjkxIDE1Ljc0TDQgOUwxMC45MSA4LjI2TDEyIDJaIiBmaWxsPSIjMDA3OEQ0Ii8+Cjwvc3ZnPgo='); }
      .swagger-ui .topbar { background-color: #007BD4; }
    `,
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
      filter: true,
      showExtensions: true,
      showCommonExtensions: true,
    },
  });

  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`🚀 Application is running on: http://localhost:${port}`);
  console.log(`📚 Swagger documentation: http://localhost:${port}/api`);
}
bootstrap();

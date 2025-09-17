# Clinic Booking Backend

A comprehensive multi-tenant clinic booking system built with NestJS, TypeORM, and PostgreSQL.

## Features

- **Multi-tenant Architecture**: Subdomain-based tenant isolation
- **Role-based Access Control**: Admin, Doctor, and Patient roles
- **JWT Authentication**: Secure authentication with tenant context
- **Appointment Management**: Complete booking flow with conflict checking
- **Doctor Scheduling**: Flexible schedule management
- **Patient Management**: Comprehensive patient profiles and history
- **Admin Dashboard**: System-wide management and analytics

## Tech Stack

- **Backend**: NestJS, TypeScript
- **Database**: PostgreSQL with TypeORM
- **Authentication**: JWT with Passport
- **Validation**: class-validator, class-transformer
- **Documentation**: Swagger/OpenAPI

## Getting Started

### Prerequisites

- Node.js (v18 or higher)
- PostgreSQL (v13 or higher)
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd clinic-booking-backend
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.example .env
```

Edit `.env` with your database configuration:
```env
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_USERNAME=your_username
DATABASE_PASSWORD=your_password
DATABASE_NAME=clinic_booking
JWT_SECRET=your_jwt_secret
```

4. Run database migrations:
```bash
npm run migration:run
```

5. Seed the database with sample data:
```bash
npm run seed
```

6. Start the development server:
```bash
npm run start:dev
```

The API will be available at `http://localhost:3000`

### API Documentation

Once the server is running, you can access the Swagger documentation at:
`http://localhost:3000/api`

## Test Credentials

After running the seed command, you can use the following test credentials to access the system:

### Universal Password
**All accounts use the same password:** `password123`

### Super Admin Credentials
- **Email:** `superadmin@clinicbooking.com`
- **Password:** `password123`
- **Role:** Super Admin
- **Tenant:** City Medical Center (citymedical)

### Admin Credentials (per tenant)

#### City Medical Center
- **Email:** `admin@citymedical.com`
- **Password:** `password123`
- **Role:** Admin

#### Wellness Family Clinic
- **Email:** `admin@wellnessfamily.com`
- **Password:** `password123`
- **Role:** Admin

#### Metro Specialist Center
- **Email:** `admin@metrospecialist.com`
- **Password:** `password123`
- **Role:** Admin

### Doctor Credentials (per tenant)

Each tenant has 4 doctors with the following pattern:

#### City Medical Center Doctors
- `dr.smith@citymedical.com` - Dr. John Smith (Cardiology)
- `dr.johnson@citymedical.com` - Dr. Sarah Johnson (Pediatrics)
- `dr.williams@citymedical.com` - Dr. Michael Williams (Orthopedics)
- `dr.brown@citymedical.com` - Dr. Emily Brown (Dermatology)

#### Wellness Family Clinic Doctors
- `dr.smith@wellnessfamily.com` - Dr. John Smith (Cardiology)
- `dr.johnson@wellnessfamily.com` - Dr. Sarah Johnson (Pediatrics)
- `dr.williams@wellnessfamily.com` - Dr. Michael Williams (Orthopedics)
- `dr.brown@wellnessfamily.com` - Dr. Emily Brown (Dermatology)

#### Metro Specialist Center Doctors
- `dr.smith@metrospecialist.com` - Dr. John Smith (Cardiology)
- `dr.johnson@metrospecialist.com` - Dr. Sarah Johnson (Pediatrics)
- `dr.williams@metrospecialist.com` - Dr. Michael Williams (Orthopedics)
- `dr.brown@metrospecialist.com` - Dr. Emily Brown (Dermatology)

### Patient Credentials (per tenant)

Each tenant has 10 patients with emails following the pattern `firstname.lastname@email.com`:

- `alice.anderson@email.com`
- `bob.baker@email.com`
- `carol.clark@email.com`
- `david.davis@email.com`
- `emma.evans@email.com`
- `frank.fisher@email.com`
- `grace.garcia@email.com`
- `henry.harris@email.com`
- `ivy.jackson@email.com`
- `jack.johnson@email.com`

### Testing Notes

- **Multi-tenant system:** Each tenant operates independently with their own users
- **Appointments:** The system includes pre-seeded appointments with various statuses
- **Schedules:** Doctors have working schedules (Mon-Fri, some Saturdays)
- **All passwords:** `password123` for easy testing

## Available Scripts

- `npm run start` - Start the production server
- `npm run start:dev` - Start development server with hot reload
- `npm run build` - Build the application
- `npm run test` - Run unit tests
- `npm run test:e2e` - Run end-to-end tests
- `npm run migration:generate` - Generate new migration
- `npm run migration:run` - Run pending migrations
- `npm run migration:revert` - Revert last migration
- `npm run seed` - Seed database with sample data

## System Architecture

### Multi-tenant Architecture

The system implements a sophisticated multi-tenant architecture with the following characteristics:

- **Subdomain-based Isolation**: Each tenant has a unique subdomain (e.g., `citymedical.yourdomain.com`)
- **Data Segregation**: All data is automatically filtered by tenant context using `tenantId`
- **JWT Context**: Authentication tokens include tenant information for secure access
- **Query Scoping**: Database queries are automatically scoped to the current tenant
- **Tenant Management**: Dynamic tenant creation and configuration

### Database Schema

The system uses the following core entities:

#### Core Entities
- **Tenant**: Multi-tenant configuration and branding
- **User**: Base user entity with role-based access
- **Doctor**: Medical professional profiles with specializations
- **Patient**: Patient profiles with medical history
- **Appointment**: Booking system with conflict resolution
- **Schedule**: Doctor availability management

#### Entity Relationships
```
Tenant (1) ←→ (N) User
User (1) ←→ (1) Doctor
User (1) ←→ (1) Patient
Doctor (1) ←→ (N) Schedule
Doctor (1) ←→ (N) Appointment
Patient (1) ←→ (N) Appointment
```

### API Endpoints

#### Authentication
- `POST /auth/login` - User authentication
- `POST /auth/register` - User registration
- `POST /auth/refresh` - Token refresh
- `POST /auth/logout` - User logout

#### User Management
- `GET /users` - List users (Admin only)
- `GET /users/:id` - Get user details
- `PUT /users/:id` - Update user profile
- `DELETE /users/:id` - Delete user (Admin only)

#### Doctor Management
- `GET /doctors` - List doctors
- `GET /doctors/:id` - Get doctor details
- `PUT /doctors/:id` - Update doctor profile
- `GET /doctors/:id/schedule` - Get doctor schedule
- `PUT /doctors/:id/schedule` - Update doctor schedule

#### Patient Management
- `GET /patients` - List patients (Doctor/Admin only)
- `GET /patients/:id` - Get patient details
- `PUT /patients/:id` - Update patient profile
- `GET /patients/:id/history` - Get medical history

#### Appointment Management
- `GET /appointments` - List appointments
- `POST /appointments` - Create appointment
- `GET /appointments/:id` - Get appointment details
- `PUT /appointments/:id` - Update appointment
- `DELETE /appointments/:id` - Cancel appointment
- `POST /appointments/:id/confirm` - Confirm appointment
- `POST /appointments/:id/complete` - Mark as completed

#### Admin Management
- `GET /admin/dashboard` - System statistics
- `GET /admin/tenants` - Manage tenants
- `GET /admin/users` - User management
- `GET /admin/reports` - Generate reports

### Security Features

#### Authentication & Authorization
- **JWT-based Authentication**: Secure token-based authentication
- **Refresh Tokens**: Automatic token renewal for seamless UX
- **Role-based Access Control (RBAC)**: Four-tier permission system
  - `SUPER_ADMIN`: System-wide access
  - `ADMIN`: Tenant-level administration
  - `DOCTOR`: Medical professional access
  - `PATIENT`: Patient portal access

#### Data Security
- **Tenant Isolation**: Complete data segregation between tenants
- **Input Validation**: Comprehensive validation using class-validator
- **SQL Injection Protection**: TypeORM query builder and parameterization
- **Password Security**: bcrypt hashing with salt rounds
- **CORS Configuration**: Configurable cross-origin resource sharing

#### API Security
- **Rate Limiting**: Configurable request throttling
- **Helmet Integration**: Security headers and protection
- **Request Sanitization**: Input cleaning and validation
- **Error Handling**: Secure error responses without data leakage

## Development

### Code Style

- Use TypeScript strict mode
- Follow ESLint and Prettier configurations
- Use meaningful variable and function names
- Write comprehensive JSDoc comments
- Follow NestJS best practices

### Database Migrations

```bash
# Generate migration
npm run migration:generate -- -n MigrationName

# Run migrations
npm run migration:run

# Revert migration
npm run migration:revert
```

### Development Workflow

1. **Feature Development**
   ```bash
   git checkout -b feature/your-feature-name
   npm run start:dev
   # Make your changes
   npm run test
   npm run build
   ```

2. **Database Changes**
   ```bash
   # After modifying entities
   npm run migration:generate -- -n YourMigrationName
   npm run migration:run
   npm run seed  # If needed
   ```

3. **Testing Changes**
   ```bash
   npm run test:unit
   npm run test:e2e
   npm run test:cov
   ```

## Deployment

### Production Deployment

#### Prerequisites
- Node.js 18+ 
- PostgreSQL 13+
- Redis (for caching)
- SSL Certificate
- Domain with subdomain support

#### Environment Setup
```bash
# Production environment variables
NODE_ENV=production
PORT=3000
DATABASE_URL=postgresql://user:password@host:5432/clinic_booking
JWT_SECRET=your-super-secure-jwt-secret
JWT_REFRESH_SECRET=your-super-secure-refresh-secret
REDIS_URL=redis://localhost:6379
```

#### Docker Deployment
```bash
# Build and run with Docker
docker build -t clinic-booking-backend .
docker run -p 3000:3000 --env-file .env.production clinic-booking-backend
```

#### Manual Deployment
```bash
# Install dependencies
npm ci --only=production

# Build application
npm run build

# Run migrations
npm run migration:run

# Start production server
npm run start:prod
```

### Monitoring & Logging

#### Health Checks
- `GET /health` - Application health status
- `GET /health/database` - Database connectivity
- `GET /health/redis` - Redis connectivity

#### Logging
- **Development**: Console logging with colors
- **Production**: JSON structured logging
- **Log Levels**: ERROR, WARN, INFO, DEBUG
- **Log Rotation**: Daily rotation with 30-day retention

#### Metrics
- Request/Response times
- Database query performance
- Authentication success/failure rates
- Tenant-specific usage statistics

## Testing

### Test Structure
```
src/
├── **/*.spec.ts     # Unit tests
test/
├── **/*.e2e-spec.ts # End-to-end tests
├── fixtures/        # Test data
└── utils/           # Test utilities
```

### Running Tests
```bash
# Unit tests
npm run test

# E2E tests
npm run test:e2e

# Test coverage
npm run test:cov

# Watch mode
npm run test:watch

# Debug mode
npm run test:debug
```

### Test Coverage Requirements
- **Minimum Coverage**: 80%
- **Critical Paths**: 95% (Authentication, Appointments)
- **Controllers**: 90%
- **Services**: 85%
- **Utilities**: 80%

## Troubleshooting

### Common Issues

#### Database Connection Issues
```bash
# Check database connectivity
npm run migration:show

# Reset database (development only)
npm run migration:revert
npm run migration:run
npm run seed
```

#### Authentication Problems
- Verify JWT secrets are set correctly
- Check token expiration times
- Ensure tenant context is properly set
- Validate user roles and permissions

#### Multi-tenant Issues
- Verify subdomain configuration
- Check tenant isolation in queries
- Validate tenant-specific data access
- Ensure proper tenant context middleware

#### Performance Issues
- Enable query logging: `TYPEORM_LOGGING=true`
- Check database indexes
- Monitor Redis cache hit rates
- Review N+1 query patterns

### Debug Mode
```bash
# Enable debug logging
DEBUG=clinic-booking:* npm run start:dev

# Database query logging
TYPEORM_LOGGING=true npm run start:dev

# Verbose error reporting
NODE_ENV=development npm run start:dev
```

## Contributing

### Development Setup
1. Fork the repository
2. Clone your fork: `git clone <your-fork-url>`
3. Install dependencies: `npm install`
4. Set up environment: `cp .env.example .env`
5. Run migrations: `npm run migration:run`
6. Seed database: `npm run seed`
7. Start development: `npm run start:dev`

### Pull Request Process
1. Create feature branch from `main`
2. Make your changes with tests
3. Ensure all tests pass
4. Update documentation if needed
5. Submit pull request with clear description

### Code Review Guidelines
- **Security**: Review for security vulnerabilities
- **Performance**: Check for performance implications
- **Testing**: Ensure adequate test coverage
- **Documentation**: Verify documentation updates
- **Multi-tenancy**: Validate tenant isolation

## Support

### Documentation
- [API Documentation](./docs/api.md)
- [Database Schema](./docs/database.md)
- [Deployment Guide](./docs/deployment.md)
- [Security Guidelines](./docs/security.md)

### Getting Help
- Create an issue for bugs or feature requests
- Check existing issues before creating new ones
- Provide detailed reproduction steps
- Include environment information

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Acknowledgments

- Built with [NestJS](https://nestjs.com/)
- Database powered by [TypeORM](https://typeorm.io/)
- Authentication via [Passport.js](http://www.passportjs.org/)
- Multi-tenancy inspired by industry best practices

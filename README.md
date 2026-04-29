# Pinak Work Force Server

A production-ready NestJS application for workforce management with multi-tenant support, role-based access control, and comprehensive leave/holiday management.

## 🏗️ Project Structure

```
src/
├── auth/              # Authentication & Authorization
├── audit/             # Audit logging
├── common/            # Shared utilities (filters, pipes, decorators)
├── config/            # Configuration files
├── constants/         # Global constants
├── interfaces/        # TypeScript interfaces & types
├── utils/             # Helper functions
├── holiday/           # Holiday management
├── leave/             # Leave management
├── permissions/       # Permission system
├── prisma/            # Database service & seeds
├── roles/             # Role management
├── tenant/            # Tenant management
└── user/              # User management
```

## 🚀 Getting Started

### Prerequisites

- Node.js 20+ 
- PostgreSQL 16+
- npm or yarn

### Installation

1. Clone the repository
```bash
git clone <repository-url>
cd "Pinak Work Force Server"
```

2. Install dependencies
```bash
npm install
```

3. Set up environment variables
```bash
cp env.example .env
# Edit .env with your configuration
```

4. Set up the database
```bash
# Run migrations
npx prisma migrate dev

# Generate Prisma Client
npx prisma generate

# Seed initial data (optional)
npm run seed:permissions
```

5. Start the development server
```bash
npm run start:dev
```

The API will be available at `http://localhost:5000/api`

## 📝 Environment Variables

Key environment variables (see `env.example` for full list):

- `DATABASE_URL` - PostgreSQL connection string
- `JWT_SECRET` - Secret key for JWT tokens
- `JWT_REFRESH_SECRET` - Secret key for refresh tokens
- `FRONTEND_URL` - Frontend application URL
- `PORT` - Server port (default: 5000)
- `NODE_ENV` - Environment (development/production)

## 🧪 Testing

```bash
# Unit tests
npm run test

# E2E tests
npm run test:e2e

# Test coverage
npm run test:cov
```

## 📦 Production Build

```bash
# Build the application
npm run build

# Start production server
npm run start:prod
```

## 🔐 Security Features

- JWT-based authentication
- Role-based access control (RBAC)
- Permission-based authorization
- Multi-tenant isolation
- Password hashing with bcryptjs
- Audit logging
- Input validation with Zod
- CORS configuration

## 🏛️ Architecture

- **Modular Architecture**: Feature-based modules for scalability
- **Dependency Injection**: NestJS IoC container
- **Database**: Prisma ORM with PostgreSQL
- **Validation**: Zod schemas for type-safe validation
- **Error Handling**: Global exception filters
- **Logging**: Structured logging with NestJS Logger

## 📚 API Documentation

API endpoints are prefixed with `/api`. Key endpoints:

- `POST /api/auth/login` - User authentication
- `GET /api/auth/me` - Get current user
- `GET /api/users` - List users (protected)
- `GET /api/leaves` - List leave applications
- `GET /api/holidays` - List holidays
- `GET /api/roles` - List roles
- `GET /api/permissions` - List permissions

## 🔧 Configuration

Configuration is managed through:
- Environment variables (`.env`)
- Config files in `src/config/`
- Constants in `src/constants/`

## 📖 Code Organization

- **Interfaces**: Centralized in `src/interfaces/`
- **Constants**: Global constants in `src/constants/`
- **Utils**: Reusable utilities in `src/utils/`
- **Config**: Environment configuration in `src/config/`

## 🚢 Deployment Checklist

- [ ] Set strong `JWT_SECRET` and `JWT_REFRESH_SECRET`
- [ ] Configure production database
- [ ] Set `NODE_ENV=production`
- [ ] Configure CORS for production frontend URL
- [ ] Set up SSL/TLS
- [ ] Configure logging and monitoring
- [ ] Set up database backups
- [ ] Review security settings
- [ ] Run migrations in production
- [ ] Test all endpoints

## 📄 License

UNLICENSED

## 🤝 Contributing

1. Create a feature branch
2. Make your changes
3. Write/update tests
4. Submit a pull request

## 📞 Support

For issues and questions, please open an issue in the repository.

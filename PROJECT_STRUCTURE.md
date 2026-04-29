# Project Structure Documentation

## 📁 Directory Structure

```
Pinak Work Force Server/
├── src/
│   ├── auth/                    # Authentication & Authorization
│   │   ├── constants/           # (removed - moved to src/constants/)
│   │   ├── decorators/          # Custom decorators (GetUser, Roles, Public)
│   │   ├── dto/                 # Data Transfer Objects
│   │   ├── guards/              # Auth guards (JWT, Roles)
│   │   ├── strategies/          # Passport strategies
│   │   ├── auth.controller.ts
│   │   ├── auth.module.ts
│   │   └── auth.service.ts
│   │
│   ├── audit/                   # Audit logging system
│   │   ├── audit.interceptor.ts
│   │   ├── audit-log.service.ts
│   │   ├── audit.module.ts
│   │   └── audit.service.ts
│   │
│   ├── common/                  # Shared utilities
│   │   ├── decorators/          # Common decorators
│   │   ├── dto/                 # Common DTOs
│   │   ├── filters/             # Exception filters
│   │   └── pipes/               # Validation pipes
│   │
│   ├── config/                  # ✨ NEW: Configuration files
│   │   ├── app.config.ts        # Application configuration
│   │   ├── database.config.ts   # Database configuration
│   │   ├── jwt.config.ts        # JWT configuration
│   │   └── index.ts             # Config exports
│   │
│   ├── constants/               # ✨ NEW: Global constants
│   │   ├── app.constants.ts     # App-wide constants
│   │   ├── permissions.constants.ts  # Permission constants
│   │   ├── roles.constants.ts   # Role constants
│   │   └── index.ts             # Constants exports
│   │
│   ├── interfaces/              # ✨ NEW: TypeScript interfaces
│   │   ├── auth.interface.ts    # Auth-related interfaces
│   │   └── index.ts             # Interface exports
│   │
│   ├── utils/                   # ✨ NEW: Utility functions
│   │   ├── date.util.ts         # Date utilities
│   │   ├── logger.util.ts       # Logger utilities
│   │   ├── pagination.util.ts   # Pagination utilities
│   │   ├── validation.util.ts   # Validation utilities
│   │   └── index.ts             # Utils exports
│   │
│   ├── middleware/              # ✨ NEW: Middleware
│   │   └── logger.middleware.ts # Request logging middleware
│   │
│   ├── holiday/                 # Holiday management
│   ├── leave/                   # Leave management
│   ├── permissions/             # Permission system
│   ├── prisma/                  # Database service
│   ├── roles/                   # Role management
│   ├── tenant/                  # Tenant management
│   ├── user/                    # User management
│   │
│   ├── app.controller.ts
│   ├── app.module.ts
│   ├── app.service.ts
│   └── main.ts
│
├── prisma/                      # Prisma schema & migrations
│   ├── migrations/
│   └── schema.prisma
│
├── test/                        # E2E tests
│   ├── app.e2e-spec.ts
│   └── jest-e2e.json
│
├── dist/                        # Compiled output (generated)
│
├── .gitignore                   # Git ignore file
├── env.example                  # ✨ NEW: Environment variables example
├── eslint.config.mjs            # ESLint configuration
├── nest-cli.json                # NestJS CLI configuration
├── package.json                 # Dependencies
├── package-lock.json            # Lock file
├── PROJECT_STRUCTURE.md         # ✨ NEW: This file
├── README.md                    # ✨ UPDATED: Project documentation
├── tsconfig.json                # TypeScript configuration
└── tsconfig.build.json          # TypeScript build configuration
```

## 🎯 Key Improvements

### 1. **Centralized Configuration** (`src/config/`)
- Environment-based configuration
- Type-safe config access
- Organized by domain (app, database, jwt)

### 2. **Global Constants** (`src/constants/`)
- All constants in one place
- Easy to maintain and update
- Clear exports via index.ts

### 3. **Type Safety** (`src/interfaces/`)
- Centralized TypeScript interfaces
- No scattered type definitions
- Better IDE support and refactoring

### 4. **Reusable Utilities** (`src/utils/`)
- Common helper functions
- Pagination, date, validation utilities
- Consistent code patterns

### 5. **Production Infrastructure**
- Environment variable templates
- Health checks and security best practices

## 📦 Import Patterns

### Before (Scattered)
```typescript
import { ROLES } from '../auth/constants/roles.constants';
import { UserPayload } from '../auth/decorators/get-user.decorator';
import { STANDARD_PERMISSIONS } from '../permissions/constants/permissions.constants';
```

### After (Centralized)
```typescript
import { ROLES, STANDARD_PERMISSIONS } from '../constants';
import { UserPayload } from '../interfaces';
```

## 🔧 Configuration Access

### Before
```typescript
const secret = process.env.JWT_SECRET || 'default';
```

### After
```typescript
const secret = configService.get<string>('jwt.secret');
```

## 🚀 Benefits

1. **Scalability**: Easy to add new features without cluttering
2. **Maintainability**: Clear organization makes code easier to find
3. **Type Safety**: Centralized interfaces prevent type errors
4. **Consistency**: Shared utilities ensure consistent patterns
5. **Developer Experience**: Better IDE support and autocomplete

## 📝 Migration Notes

- All imports have been updated to use new centralized locations
- Old constants files have been removed
- Configuration now uses NestJS ConfigModule with typed access
- All interfaces moved to `src/interfaces/`

## 🔄 Next Steps

1. Review and test all endpoints
2. Update any custom scripts that reference old paths
3. Configure production environment variables
4. Add monitoring and logging as needed


# Stage 1: Build stage
FROM node:24-alpine AS builder

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./
COPY tsconfig*.json ./
COPY nest-cli.json ./

# Copy Prisma schema (needed before npm install for postinstall script)
COPY prisma ./prisma/

# Install all dependencies (including devDependencies for build)
# Using `npm install` instead of `npm ci` because there is no package-lock.json in the context
RUN npm install && npm cache clean --force

# Generate Prisma Client
RUN npx prisma generate

# Copy source code
COPY src ./src
COPY prisma.config.ts ./
COPY prisma.ts ./

# Build the application
RUN npm run build

# Stage 2: Production stage
FROM node:24-alpine AS production

# Set working directory
WORKDIR /app

# Install Prisma CLI globally (useful for migrations)
RUN npm install -g prisma@^7.2.0

# Copy package files
COPY package*.json ./

# Copy Prisma schema and migrations (needed before npm install for postinstall script)
COPY prisma ./prisma/

# Install only production dependencies
# Using `npm install --omit=dev` instead of `npm ci` because there is no package-lock.json in the context
RUN npm install --omit=dev && npm cache clean --force

# Generate Prisma Client for production
RUN npx prisma generate

# Copy built application from builder stage
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma.config.ts ./
COPY --from=builder /app/prisma.ts ./

# Create uploads directory for file uploads
RUN mkdir -p uploads/policies

# Expose the application port (will be overridden by PORT env var if set)
EXPOSE 5000

# Set default environment to production
# Note: All other environment variables should be provided at runtime via:
# - docker run -e VAR=value
# - docker-compose.yml environment section
# - --env-file .env
ENV NODE_ENV=production

# Health check (uses PORT env var or defaults to 5000)
HEALTHCHECK --interval=30s --timeout=3s --start-period=40s --retries=3 \
    CMD node -e "const port = process.env.PORT || 5000; require('http').get(`http://localhost:${port}/api/health`, (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})" || exit 1

# Start the application
# Environment variables are loaded via dotenv/config in main.ts
CMD ["node", "dist/src/main.js"]


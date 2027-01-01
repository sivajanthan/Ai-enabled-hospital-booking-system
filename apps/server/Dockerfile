FROM node:22-alpine AS base
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY prisma ./prisma
COPY src ./src

# Switch Prisma schema to PostgreSQL in Docker production images
RUN cp prisma/schema.postgresql.prisma prisma/schema.prisma && npx prisma generate

RUN addgroup -S appgroup && adduser -S appuser -G appgroup
USER appuser

EXPOSE 5000
CMD ["sh", "-c", "npx prisma db push && node prisma/seed.js && node src/server.js"]

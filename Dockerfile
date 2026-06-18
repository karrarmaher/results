FROM node:22-alpine AS base

# Install dependencies only when needed
FROM base AS deps
# Check https://github.com/nodejs/docker-node/tree/b4117f9333da4138b03a546ec926ef50a31506c3#nodealpine to understand why libc6-compat might be needed.
RUN apk add --no-cache libc6-compat python3 make g++
WORKDIR /app

# Install dependencies based on the preferred package manager
COPY package.json yarn.lock* package-lock.json* pnpm-lock.yaml* ./
RUN \
  if [ -f yarn.lock ]; then yarn --frozen-lockfile; \
  elif [ -f package-lock.json ]; then npm ci; \
  elif [ -f pnpm-lock.yaml ]; then yarn global add pnpm && pnpm i --frozen-lockfile; \
  else echo "Lockfile not found." && npm install; \
  fi

# Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Next.js telemetry is disabled
ENV NEXT_TELEMETRY_DISABLED=1

# Generate Prisma Client (DATABASE_URL is needed for schema validation at build time)
ENV DATABASE_URL="file:./resultr_v1_dev.db"
RUN npx prisma generate

RUN npm run build

# Production image, copy all the files and run next
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
# Must point at the DB that is actually copied into /app below. The previous
# value ("file:../resultr_v1_dev.db") resolved to a different, EMPTY file — so the
# app saw no admins and every login failed with "wrong username or password".
ENV DATABASE_URL="file:./resultr_v1_dev.db"

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs
RUN mkdir -p /app && chown nextjs:nodejs /app

COPY --from=builder /app/public ./public

# Automatically leverage output traces to reduce image size
# https://nextjs.org/docs/advanced-features/output-file-tracing
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder --chown=nextjs:nodejs /app/package.json ./package.json
COPY --from=builder --chown=nextjs:nodejs /app/seed.js ./seed.js
# Working DB (read/write at runtime) + a read-only TEMPLATE copy. seed.js restores
# the template into the working path if the latter is missing/empty — e.g. when a
# fresh Docker volume is mounted over /app/resultr_v1_dev.db.
COPY --from=builder --chown=nextjs:nodejs /app/resultr_v1_dev.db ./resultr_v1_dev.db
COPY --from=builder --chown=nextjs:nodejs /app/resultr_v1_dev.db ./db-template/resultr_v1_dev.db

USER nextjs


EXPOSE 3232
ENV PORT=3232
ENV HOSTNAME="0.0.0.0"

# The shipped database already has the full, correct schema, so we do NOT run
# `prisma db push` at startup (it required the dev-only Prisma CLI and could drop
# data). seed.js only adds a default admin if the table is empty, then we serve.
CMD ["sh", "-c", "node seed.js && node server.js"]

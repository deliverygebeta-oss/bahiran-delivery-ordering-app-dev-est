# Build stage
FROM oven/bun:1.2-alpine AS builder

WORKDIR /app

# Build-time env for Vite
ARG VITE_API_BASE_URL=https://app.bahirandelivery.com
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

# Copy dependency files first
COPY package.json bun.lock* bun.lockb* ./

# Install dependencies with Bun
RUN bun install

# Copy project files
COPY . .

# Build Vite app with Bun
RUN bun run build

# Serve stage
FROM nginx:alpine

RUN rm /etc/nginx/conf.d/default.conf

COPY nginx.conf /etc/nginx/conf.d/

COPY --from=builder /app/dist /usr/share/nginx/html

WORKDIR /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=40s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost/health || exit 1

CMD ["nginx", "-g", "daemon off;"]
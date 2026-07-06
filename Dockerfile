# Build stage
FROM oven/bun:1.2-alpine AS builder

WORKDIR /app

ARG VITE_API_BASE_URL=https://app.bahirandelivery.com
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

COPY package.json bun.lock* bun.lockb* ./

RUN bun install

COPY . .

RUN bun run build


# Serve stage
FROM nginx:alpine

# Install curl so Docker/Coolify healthcheck can work
RUN apk add --no-cache curl

# Replace default nginx config
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy Vite build output
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS http://127.0.0.1/health || exit 1

CMD ["nginx", "-g", "daemon off;"]
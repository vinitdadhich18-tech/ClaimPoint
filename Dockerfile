# Stage 1: Build React frontend
FROM node:22-alpine AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Stage 2: Production Node.js runtime
FROM node:22-alpine
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

COPY backend/package*.json ./backend/
RUN npm --prefix backend ci --omit=dev

COPY backend/ ./backend/
COPY --from=frontend-builder /app/frontend/dist ./frontend/dist

RUN addgroup -S appgroup && adduser -S appuser -G appgroup \
  && mkdir -p /var/lib/claimpoint/uploads \
  && chown -R appuser:appgroup /var/lib/claimpoint/uploads
USER appuser

EXPOSE 8080

CMD ["node", "backend/server.js"]

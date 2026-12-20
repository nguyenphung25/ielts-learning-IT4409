FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci
COPY backend backend
COPY frontend frontend
RUN npm run build

FROM node:24-bookworm-slim AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --omit=dev --workspace backend

FROM node:24-bookworm-slim
ENV NODE_ENV=production PORT=4000 DB_PATH=/data/app.db TZ=Asia/Ho_Chi_Minh
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY backend/package.json ./backend/
COPY backend/src ./backend/src
COPY backend/data/ ./backend/data/
COPY --from=build /app/frontend/dist ./frontend/dist
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME ["/data"]
EXPOSE 4000
CMD ["node", "backend/src/index.ts"]

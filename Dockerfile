# Build
# Node 24: el Nest CLI 12 no corre en Node 20 (ERR_REQUIRE_CYCLE_MODULE)
FROM node:24-alpine AS build
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Runtime
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=prod
ENV PORT=4100
# Fotos y videos subidos desde Camina OS: monta un volumen aquí (ver deploy/docker-compose.example.yml)
ENV UPLOADS_DIR=/app/uploads
# CV de postulaciones: privados, también en un volumen
ENV CV_DIR=/app/private/cv

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /app/dist ./dist
RUN mkdir -p /app/uploads /app/private/cv && chown -R node:node /app/uploads /app/private

USER node
EXPOSE 4100
CMD ["node", "./dist/main.js"]

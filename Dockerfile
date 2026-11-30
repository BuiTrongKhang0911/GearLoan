FROM node:24-bookworm-slim AS install
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/package.json
COPY frontend/package.json frontend/package.json
RUN npm ci

FROM install AS build
COPY frontend frontend
RUN npm run build

FROM install AS migration
COPY .sequelizerc ./
COPY backend/database backend/database
USER node
CMD ["npm", "run", "db:migrate"]

FROM node:24-bookworm-slim AS runtime
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/package.json
COPY frontend/package.json frontend/package.json
RUN npm ci --omit=dev
COPY backend/src backend/src
COPY docs/openapi.yaml docs/openapi.yaml
COPY --from=build /app/frontend/dist frontend/dist
USER node
EXPOSE 8080
CMD ["node", "backend/src/server.js"]

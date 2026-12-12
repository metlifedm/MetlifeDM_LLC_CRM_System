FROM node:24-alpine AS build

WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/package.json
COPY apps/crm/package.json apps/crm/package.json
RUN npm ci --workspace @metlifedm/crm --include-workspace-root=false

COPY apps/crm ./apps/crm
ARG VITE_APP_NAME="MetlifeDM CRM"
ARG VITE_API_BASE_URL="/api/v1"
ENV VITE_APP_NAME=$VITE_APP_NAME
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN npm run build --workspace @metlifedm/crm

FROM nginx/nginx-unprivileged:1.31.10-alpine3.24-slim AS runtime

COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/crm/dist /usr/share/nginx/html

USER 101
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:8080/healthz || exit 1

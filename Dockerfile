# One image for every environment: the build takes no environment's values. The container reads
# ENVIRONMENT when it starts (docker-entrypoint.sh).
FROM node:22-alpine AS builder

ENV PNPM_HOME="/usr/bin"
ENV NODE_OPTIONS="--max-old-space-size=8192"

RUN apk add --no-cache git
RUN npm install -g corepack@latest
RUN corepack enable pnpm

WORKDIR /app

COPY . ./

RUN pnpm install --frozen-lockfile
RUN pnpm prebuild:ci
RUN pnpm build

FROM nginx:1.16.0-alpine

COPY --from=builder ./app/nginx.conf /etc/nginx/
COPY --from=builder /app/docker-entrypoint.sh /docker-entrypoint.sh
COPY --from=builder /app/out /usr/share/nginx/html

EXPOSE 80/tcp

ENTRYPOINT ["/docker-entrypoint.sh"]
CMD ["nginx", "-g", "daemon off;"]

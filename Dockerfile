# One image for every environment: the build takes no environment's values. The container reads
# ENVIRONMENT when it starts (docker-entrypoint.sh).
FROM node:22-alpine AS builder

ENV PNPM_HOME="/usr/bin"
ENV NODE_OPTIONS="--max-old-space-size=8192"

RUN apk add --no-cache git
RUN npm install -g corepack@0.37.0
RUN corepack enable pnpm

WORKDIR /app

COPY . ./

RUN pnpm install --frozen-lockfile
RUN pnpm prebuild:ci
RUN pnpm build

# nginx stable, unprivileged: it runs as uid 101 and serves on port 80 (nginx.conf), which needs a
# runtime that lets unprivileged processes bind it (net.ipv4.ip_unprivileged_port_start=0).
FROM ghcr.io/nginx/nginx-unprivileged:1.30.9-alpine@sha256:b21a4fb0c5ab736b3f6f6f268d1b99880a1e5b3d45bab58791280ec317aaa25d

COPY --from=builder ./app/nginx.conf /etc/nginx/
COPY --from=builder /app/docker-entrypoint.sh /docker-entrypoint.sh
COPY --from=builder /app/out /usr/share/nginx/html

EXPOSE 80/tcp

ENTRYPOINT ["/docker-entrypoint.sh"]
CMD ["nginx", "-g", "daemon off;"]

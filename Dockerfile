FROM node:26.15.0-bookworm-slim AS build
WORKDIR /app

COPY package.json pnpm-lock.yaml ./
RUN npm install --global "$(node -p 'require("./package.json").packageManager')" \
    && pnpm install --frozen-lockfile

COPY tsconfig.json vite.config.ts ./
COPY src ./src
COPY public ./public
# Keep the prerenderer's temporary localhost server and its client on IPv4.
RUN NODE_OPTIONS=--dns-result-order=ipv4first pnpm build && test -s dist/client/index.html

FROM nginxinc/nginx-unprivileged:stable-alpine
COPY --from=build /app/dist/client/ /usr/share/nginx/html/
EXPOSE 8080

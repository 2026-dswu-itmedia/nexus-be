FROM node:22.22.3-bookworm-slim AS build
WORKDIR /app
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile --non-interactive --network-timeout 120000 --network-concurrency 4
COPY tsconfig*.json nest-cli.json ./
COPY src ./src
RUN yarn build

FROM node:22.22.3-bookworm-slim AS production
ENV NODE_ENV=production
WORKDIR /app
COPY --chown=node:node package.json yarn.lock ./
RUN yarn install --frozen-lockfile --production --non-interactive --network-timeout 120000 --network-concurrency 4 && yarn cache clean
COPY --from=build --chown=node:node /app/dist ./dist
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 CMD node -e "fetch('http://127.0.0.1:4000/api/artworks/health-check/reviews').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/main.js"]

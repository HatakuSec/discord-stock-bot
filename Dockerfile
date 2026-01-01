FROM node:20-bullseye-slim AS builder
WORKDIR /app

# install pnpm
RUN npm install -g pnpm@9

COPY package.json pnpm-lock.yaml* ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm build

FROM node:20-bullseye-slim
WORKDIR /app
ENV NODE_ENV=production

# copy production deps and build
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY package.json ./

USER node
EXPOSE 3000
CMD ["node", "dist/src/server.js"]

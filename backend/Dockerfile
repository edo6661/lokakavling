FROM node:20-bookworm-slim AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY prisma ./prisma/
COPY . .
RUN npx prisma generate
RUN npm run build 

FROM node:20-bookworm-slim
WORKDIR /app

RUN apt-get update -y && \
    apt-get install -y openssl tzdata qpdf && \
    rm -rf /var/lib/apt/lists/*

ENV TZ=Asia/Jakarta

COPY package*.json ./
RUN npm ci --omit=dev && npm install --no-save prisma@6.19.2 tsx
COPY prisma ./prisma/
COPY scripts ./scripts/
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/src ./src
COPY --from=builder /app/assets ./assets
RUN mkdir -p /app/uploads/seed/public /app/uploads/seed/docs /app/uploads/user
RUN npx prisma generate

EXPOSE 3000
CMD ["npm", "start"]
# node:sqlite is built in from Node 22.5, so there is nothing to compile.
FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

# SQLite needs a writable, persistent location. Mount a volume here.
VOLUME ["/app/data"]
ENV DATA_DIR=/app/data DB_PATH=/app/data/spectrum.db

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD node -e "fetch('http://127.0.0.1:3000/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]

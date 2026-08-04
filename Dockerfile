# node:sqlite is built in from Node 22.5, so there is nothing to compile.
FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

# Uploads must persist across image rebuilds. The database should be MySQL in
# production (see DEPLOY-HOSTINGER.md); the SQLite path is here for a
# self-contained container.
VOLUME ["/app/data", "/app/uploads"]
ENV DATA_DIR=/app/data DB_PATH=/app/data/spectrum.db UPLOAD_DIR=/app/uploads

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD node -e "fetch('http://127.0.0.1:3000/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]

FROM node:22-bookworm-slim

ENV NODE_ENV=production \
    PORT=3889 \
    TZ=Asia/Ho_Chi_Minh \
    RUNNING_IN_DOCKER=1

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates tzdata ffmpeg \
    && ln -snf /usr/share/zoneinfo/$TZ /etc/localtime \
    && echo $TZ > /etc/timezone \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY *.js ./
COPY admin_views ./admin_views
COPY public ./public

RUN mkdir -p /app/data/tts_cache /app/data/public_assets /app/data/.secrets \
    && chmod 700 /app/data/.secrets \
    && chown -R node:node /app

USER node

EXPOSE 3889

HEALTHCHECK --interval=20s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3889)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "--no-warnings=ExperimentalWarning", "server.js"]

FROM node:24-slim

ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_DIR=/app/data

WORKDIR /app

COPY package.json ./
COPY index.html styles.css app.js server.js ./
COPY photos ./photos
COPY data ./data

RUN chown -R node:node /app

USER node

EXPOSE 3000

VOLUME ["/app/data"]

CMD ["npm", "start"]

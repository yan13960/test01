FROM node:24-bookworm-slim
ENV NODE_ENV=production PORT=3000 WORKBENCH_DATA_DIR=/app/data
WORKDIR /app
COPY package.json server.js app.js index.html styles.css ./
RUN mkdir -p /app/data/uploads && chown -R node:node /app/data
USER node
EXPOSE 3000
CMD ["node", "server.js"]

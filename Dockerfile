FROM node:22-alpine
ARG GIT_COMMIT=local
ENV GIT_COMMIT=$GIT_COMMIT
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY index.html journey.html strata-vs-lmstudio.html guide.html styles.css server.js footer.js ./
COPY scripts ./scripts
COPY assets ./assets
EXPOSE 8080
CMD ["node", "server.js"]

FROM node:22-alpine
ARG GIT_COMMIT=local
ARG DEPLOYED_AT=local
ENV GIT_COMMIT=$GIT_COMMIT
ENV DEPLOYED_AT=$DEPLOYED_AT
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY index.html guide.html models.html journey.html strata-vs-lmstudio.html styles.css server.js footer.js ./
COPY scripts ./scripts
COPY assets ./assets
EXPOSE 8080
CMD ["node", "server.js"]

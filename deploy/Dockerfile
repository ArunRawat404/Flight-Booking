# One image with all services, SERVICES decides which of them run. Build it from the root of the project:
#   docker build -f deploy/Dockerfile -t flight-booking .
FROM node:20-alpine

ENV NODE_ENV=production
WORKDIR /app
RUN chown node:node /app
USER node

COPY --chown=node:node backend/Flight-API-Gateway/package*.json Flight-API-Gateway/
COPY --chown=node:node backend/Flight-Service/package*.json Flight-Service/
COPY --chown=node:node backend/Flight-Booking-Service/package*.json Flight-Booking-Service/
COPY --chown=node:node backend/Flight-Notification-Service/package*.json Flight-Notification-Service/
RUN for service in Flight-*; do npm ci --omit=dev --prefix "$service" || exit 1; done && npm cache clean --force

COPY --chown=node:node backend/ ./
COPY --chown=node:node deploy/*.js ./

EXPOSE 3000 4000 5000
CMD ["node", "start.js"]

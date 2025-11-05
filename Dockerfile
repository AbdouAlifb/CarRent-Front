# Build Stage
FROM node:18 AS build

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm install

# Copy source code
COPY . .

ARG REACT_APP_BASE_URL
ARG REACT_APP_GOOGLE_CLIENT_ID
ARG REACT_APP_META_PIXEL_ID
ENV REACT_APP_BASE_URL=$REACT_APP_BASE_URL
ENV REACT_APP_GOOGLE_CLIENT_ID=$REACT_APP_GOOGLE_CLIENT_ID
ENV REACT_APP_META_PIXEL_ID=$REACT_APP_META_PIXEL_ID
RUN printenv | grep -E 'REACT_APP_' || true
# Build the app
RUN npm run build

# Production Stage
FROM nginx:alpine

# Copy built files from build stage
COPY --from=build /app/build /usr/share/nginx/html

# Copy custom Nginx configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Expose port 80
EXPOSE 80

# Start Nginx server
CMD ["nginx", "-g", "daemon off;"]

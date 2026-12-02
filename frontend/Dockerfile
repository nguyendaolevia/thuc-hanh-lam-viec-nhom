# Ảnh frontend cho bản demo: build Vite (gọi API thật) rồi phục vụ qua nginx có HTTPS.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ENV VITE_USE_MOCK=false
RUN npm run build

FROM nginx:1.27-alpine
RUN apk add --no-cache openssl
COPY deploy/default.conf.template /etc/nginx/templates/default.conf.template
COPY deploy/ensure-cert.sh /docker-entrypoint.d/05-ensure-cert.sh
# file có thể bị đổi sang CRLF khi checkout trên Windows
RUN sed -i 's/\r$//' /docker-entrypoint.d/05-ensure-cert.sh /etc/nginx/templates/default.conf.template \
    && chmod +x /docker-entrypoint.d/05-ensure-cert.sh
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80 443

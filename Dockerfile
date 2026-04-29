FROM node:20-alpine AS ui-builder
WORKDIR /app/ui
COPY ui/package*.json ./
RUN npm ci
COPY ui/ ./
RUN npm run build

FROM golang:1.22-alpine AS go-builder
WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download
COPY . .
COPY --from=ui-builder /app/pkg/server/static ./pkg/server/static
RUN go build -o bid-observoor .

FROM debian:bookworm-slim
WORKDIR /app
COPY --from=go-builder /app/bid-observoor ./
EXPOSE 8080
ENTRYPOINT ["./bid-observoor"]

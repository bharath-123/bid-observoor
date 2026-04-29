.PHONY: build build-ui build-go clean

build: build-ui build-go

build-ui:
	cd ui && npm ci && npm run build

build-go:
	go build -o bid-observoor .

clean:
	rm -f bid-observoor
	rm -rf pkg/server/static
	mkdir -p pkg/server/static
	touch pkg/server/static/index.html

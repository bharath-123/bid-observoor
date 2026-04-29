# Bid Observoor

A real-time tool for observing ePBS execution payload bids propagating on the Ethereum P2P network, built for the glamsterdam devnet.

It connects to a Prysm beacon node, subscribes to `execution_payload_bid` SSE events, and streams them to a browser UI over WebSocket. For each slot you get a scatter plot of bid value (ETH) vs. time in slot, with click-to-inspect details on any bid.

## What it shows

- **Timing diagram** — X axis is time within the 12-second slot, Y axis is bid value in ETH. Each dot is a bid; each color is a builder.
- **Bid details** — click any dot to see the full bid: builder index, fee recipient, value, execution payment, blob commitments, block/parent hashes, signature, and raw JSON.
- **Slot navigation** — browse past slots or watch the current slot update live.
- **Demo mode** — no beacon node? Hit the Demo button to explore with synthetic bids.

## Usage

### From source

```bash
make build
./bid-observoor --beacon-url http://<beacon-node>:3500
```

Open `http://localhost:8080`.

### Docker

```bash
docker build -t bid-observoor .
docker run -p 8080:8080 bid-observoor --beacon-url http://<beacon-node>:3500
```

### Flags

| Flag | Default | Description |
|------|---------|-------------|
| `--beacon-url` | `http://localhost:3500` | Prysm beacon node HTTP URL |
| `--port` | `8080` | Port to serve the UI on |

## Architecture

```
Prysm beacon node
  └─ SSE /eth/v1/events?topics=execution_payload_bid
       └─ Go backend (bid-observoor)
            ├─ subscribes to SSE, reconnects on failure
            ├─ fetches genesis for slot timing
            └─ fans out bids over WebSocket (/ws)
                 └─ React UI (served from same binary)
                      ├─ Recharts scatter plot
                      └─ Bid detail panel
```

The Go binary serves the compiled React SPA and the `/ws` WebSocket endpoint from the same port. No CORS configuration needed.

## Development

```bash
# Run the UI dev server (hot reload)
cd ui && npm run dev

# In another terminal, run the Go backend
go run . --beacon-url http://<beacon-node>:3500
```

The Vite dev server proxies nothing — WebSocket connects to whatever host serves the page, so point your browser at the Go backend (`localhost:8080`) during development, or configure a proxy in `vite.config.ts` for hot-reload iteration.

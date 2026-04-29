package server

import (
	"context"
	"encoding/json"

	"github.com/gorilla/websocket"
	"github.com/sirupsen/logrus"

	"github.com/ethpandaops/bid-observoor/pkg/types"
)

type wsMsg struct {
	Type string `json:"type"`
	Data any    `json:"data"`
}

// Hub fans out bid and genesis events to all connected WebSocket clients.
// All writes go through the Run goroutine so there are no concurrent-write races.
type Hub struct {
	register   chan *websocket.Conn
	unregister chan *websocket.Conn
	clients    map[*websocket.Conn]struct{}
	bidCh      <-chan *types.BidData
	genesisCh  <-chan *types.GenesisData
	genesis    *types.GenesisData
	log        *logrus.Logger
}

func NewHub(bidCh <-chan *types.BidData, genesisCh <-chan *types.GenesisData, log *logrus.Logger) *Hub {
	return &Hub{
		register:   make(chan *websocket.Conn, 16),
		unregister: make(chan *websocket.Conn, 16),
		clients:    make(map[*websocket.Conn]struct{}),
		bidCh:      bidCh,
		genesisCh:  genesisCh,
		log:        log,
	}
}

// Register enqueues a new client. Must be called from the HTTP handler goroutine.
func (h *Hub) Register(conn *websocket.Conn) {
	h.register <- conn
}

// Unregister enqueues a client removal.
func (h *Hub) Unregister(conn *websocket.Conn) {
	h.unregister <- conn
}

// Run processes all events. Must be started in its own goroutine.
func (h *Hub) Run(ctx context.Context) {
	for {
		select {
		case <-ctx.Done():
			return

		case conn := <-h.register:
			h.clients[conn] = struct{}{}
			h.log.WithField("clients", len(h.clients)).Debug("WebSocket client connected")
			// Send current genesis so the client can compute slot times immediately.
			if h.genesis != nil {
				h.write(conn, wsMsg{Type: "genesis", Data: h.genesis})
			}

		case conn := <-h.unregister:
			if _, ok := h.clients[conn]; ok {
				delete(h.clients, conn)
				conn.Close()
				h.log.WithField("clients", len(h.clients)).Debug("WebSocket client disconnected")
			}

		case g, ok := <-h.genesisCh:
			if !ok {
				return
			}
			h.genesis = g
			h.broadcast(wsMsg{Type: "genesis", Data: g})

		case bid, ok := <-h.bidCh:
			if !ok {
				return
			}
			h.broadcast(wsMsg{Type: "bid", Data: bid})
		}
	}
}

func (h *Hub) broadcast(msg wsMsg) {
	data, err := json.Marshal(msg)
	if err != nil {
		return
	}
	for conn := range h.clients {
		if err := conn.WriteMessage(websocket.TextMessage, data); err != nil {
			h.log.WithError(err).Debug("Failed to write to client, removing")
			delete(h.clients, conn)
			conn.Close()
		}
	}
}

func (h *Hub) write(conn *websocket.Conn, msg wsMsg) {
	data, err := json.Marshal(msg)
	if err != nil {
		return
	}
	if err := conn.WriteMessage(websocket.TextMessage, data); err != nil {
		h.log.WithError(err).Debug("Failed to write to client")
	}
}

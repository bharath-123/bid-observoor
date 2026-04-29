package server

import (
	"embed"
	"fmt"
	"io/fs"
	"net/http"

	"github.com/gorilla/mux"
	"github.com/gorilla/websocket"
	"github.com/sirupsen/logrus"
)

//go:embed static
var staticFS embed.FS

var upgrader = websocket.Upgrader{
	CheckOrigin: func(_ *http.Request) bool { return true },
}

type Server struct {
	port int
	hub  *Hub
	log  *logrus.Logger
}

func New(port int, hub *Hub, log *logrus.Logger) *Server {
	return &Server{port: port, hub: hub, log: log}
}

func (s *Server) Start() {
	r := mux.NewRouter()
	r.HandleFunc("/ws", s.wsHandler)

	// Serve the embedded SPA for everything else.
	sub, err := fs.Sub(staticFS, "static")
	if err != nil {
		s.log.WithError(err).Fatal("Failed to create static sub-filesystem")
	}
	r.PathPrefix("/").Handler(http.FileServer(http.FS(sub)))

	addr := fmt.Sprintf(":%d", s.port)
	s.log.WithField("addr", addr).Info("HTTP server listening")

	if err := http.ListenAndServe(addr, r); err != nil {
		s.log.WithError(err).Fatal("HTTP server error")
	}
}

func (s *Server) wsHandler(w http.ResponseWriter, r *http.Request) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		s.log.WithError(err).Debug("WebSocket upgrade failed")
		return
	}

	s.hub.Register(conn)
	defer s.hub.Unregister(conn)

	// Read loop — keeps the handler alive and detects client disconnect.
	for {
		if _, _, err := conn.ReadMessage(); err != nil {
			break
		}
	}
}

package cmd

import (
	"context"
	"os"
	"os/signal"
	"syscall"

	"github.com/sirupsen/logrus"
	"github.com/spf13/cobra"

	"github.com/ethpandaops/bid-observoor/pkg/beacon"
	"github.com/ethpandaops/bid-observoor/pkg/server"
	"github.com/ethpandaops/bid-observoor/pkg/types"
)

var rootCmd = &cobra.Command{
	Use:   "bid-observoor",
	Short: "ePBS bid visualization for the glamsterdam devnet",
	RunE:  run,
}

func init() {
	rootCmd.Flags().String("beacon-url", "http://localhost:3500", "Beacon node URL")
	rootCmd.Flags().Int("port", 8080, "HTTP server port")
}

func Execute() error {
	return rootCmd.Execute()
}

func run(cmd *cobra.Command, _ []string) error {
	beaconURL, _ := cmd.Flags().GetString("beacon-url")
	port, _ := cmd.Flags().GetInt("port")

	log := logrus.New()
	log.SetOutput(os.Stdout)
	log.SetFormatter(&logrus.TextFormatter{FullTimestamp: true})

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	bidCh := make(chan *types.BidData, 64)
	genesisCh := make(chan *types.GenesisData, 1)

	sseClient := beacon.NewSSEClient(beaconURL, bidCh, genesisCh, log)
	hub := server.NewHub(bidCh, genesisCh, log)
	srv := server.New(port, hub, log)

	go sseClient.Start(ctx)
	go hub.Run(ctx)
	go srv.Start()

	log.WithFields(logrus.Fields{
		"port":       port,
		"beacon_url": beaconURL,
	}).Info("bid-observoor started")

	sigCh := make(chan os.Signal, 1)
	signal.Notify(sigCh, syscall.SIGINT, syscall.SIGTERM)
	<-sigCh

	return nil
}

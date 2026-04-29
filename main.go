package main

import (
	"os"

	"github.com/ethpandaops/bid-observoor/cmd"
)

func main() {
	if err := cmd.Execute(); err != nil {
		os.Exit(1)
	}
}

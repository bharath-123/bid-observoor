package beacon

import (
	"bufio"
	"context"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/sirupsen/logrus"

	"github.com/ethpandaops/bid-observoor/pkg/types"
)

type SSEClient struct {
	beaconURL string
	bidCh     chan<- *types.BidData
	genesisCh chan<- *types.GenesisData
	log       *logrus.Logger
}

func NewSSEClient(beaconURL string, bidCh chan<- *types.BidData, genesisCh chan<- *types.GenesisData, log *logrus.Logger) *SSEClient {
	return &SSEClient{
		beaconURL: strings.TrimRight(beaconURL, "/"),
		bidCh:     bidCh,
		genesisCh: genesisCh,
		log:       log,
	}
}

func (c *SSEClient) Start(ctx context.Context) {
	// Fetch genesis with retry before starting bid stream.
	for {
		genesis, err := c.fetchGenesis(ctx)
		if err != nil {
			c.log.WithError(err).Warn("Failed to fetch genesis, retrying in 5s")
			select {
			case <-ctx.Done():
				return
			case <-time.After(5 * time.Second):
			}
			continue
		}

		select {
		case c.genesisCh <- genesis:
		default:
		}

		c.log.WithFields(logrus.Fields{
			"genesis_time":     genesis.GenesisTime,
			"seconds_per_slot": genesis.SecondsPerSlot,
		}).Info("Genesis loaded")
		break
	}

	// Stream bids with reconnect.
	for {
		select {
		case <-ctx.Done():
			return
		default:
		}

		if err := c.stream(ctx); err != nil && ctx.Err() == nil {
			c.log.WithError(err).Warn("SSE connection lost, reconnecting in 5s")
			select {
			case <-ctx.Done():
				return
			case <-time.After(5 * time.Second):
			}
		}
	}
}

type genesisResponse struct {
	Data struct {
		GenesisTime json.RawMessage `json:"genesis_time"`
	} `json:"data"`
}

func (c *SSEClient) fetchGenesis(ctx context.Context) (*types.GenesisData, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, c.beaconURL+"/eth/v1/beacon/genesis", nil)
	if err != nil {
		return nil, err
	}

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	var r genesisResponse
	if err := json.NewDecoder(resp.Body).Decode(&r); err != nil {
		return nil, err
	}

	gt, err := parseUint64Field(r.Data.GenesisTime)
	if err != nil {
		return nil, fmt.Errorf("invalid genesis_time: %w", err)
	}

	return &types.GenesisData{
		GenesisTime:    int64(gt),
		SecondsPerSlot: 12,
	}, nil
}

// parseUint64Field handles both JSON string ("1234") and JSON number (1234).
func parseUint64Field(raw json.RawMessage) (uint64, error) {
	if len(raw) == 0 {
		return 0, fmt.Errorf("missing value")
	}
	if raw[0] == '"' {
		var s string
		if err := json.Unmarshal(raw, &s); err != nil {
			return 0, err
		}
		return strconv.ParseUint(s, 10, 64)
	}
	var n uint64
	return n, json.Unmarshal(raw, &n)
}

func (c *SSEClient) stream(ctx context.Context) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet,
		c.beaconURL+"/eth/v1/events?topics=execution_payload_bid", nil)
	if err != nil {
		return err
	}

	req.Header.Set("Accept", "text/event-stream")
	req.Header.Set("Cache-Control", "no-cache")
	req.Header.Set("Connection", "keep-alive")

	resp, err := (&http.Client{Timeout: 0}).Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("beacon node returned status %d", resp.StatusCode)
	}

	c.log.Info("Connected to beacon node SSE stream")

	reader := bufio.NewReader(resp.Body)

	var eventType string
	var eventData strings.Builder

	for {
		select {
		case <-ctx.Done():
			return ctx.Err()
		default:
		}

		line, err := reader.ReadString('\n')
		if err != nil {
			return fmt.Errorf("stream read error: %w", err)
		}

		line = strings.TrimSpace(line)

		if line == "" {
			if eventType == "execution_payload_bid" && eventData.Len() > 0 {
				c.handleBid(eventData.String())
			}
			eventType = ""
			eventData.Reset()
			continue
		}

		if after, ok := strings.CutPrefix(line, "event:"); ok {
			eventType = strings.TrimSpace(after)
		} else if after, ok := strings.CutPrefix(line, "data:"); ok {
			eventData.WriteString(strings.TrimSpace(after))
		}
	}
}

type bidEventJSON struct {
	Message struct {
		Slot                  string   `json:"slot"`
		ParentBlockHash       string   `json:"parent_block_hash"`
		ParentBlockRoot       string   `json:"parent_block_root"`
		BlockHash             string   `json:"block_hash"`
		PrevRandao            string   `json:"prev_randao"`
		FeeRecipient          string   `json:"fee_recipient"`
		GasLimit              string   `json:"gas_limit"`
		BuilderIndex          string   `json:"builder_index"`
		Value                 string   `json:"value"`
		ExecutionPayment      string   `json:"execution_payment"`
		BlobKZGCommitments    []string `json:"blob_kzg_commitments"`
		ExecutionRequestsRoot string   `json:"execution_requests_root"`
	} `json:"message"`
	Signature string `json:"signature"`
}

func (c *SSEClient) handleBid(data string) {
	var raw bidEventJSON
	if err := json.Unmarshal([]byte(data), &raw); err != nil {
		c.log.WithError(err).Debug("Failed to parse bid event")
		return
	}

	msg := &raw.Message

	slot, _ := strconv.ParseUint(msg.Slot, 10, 64)
	gasLimit, _ := strconv.ParseUint(msg.GasLimit, 10, 64)
	builderIndex, _ := strconv.ParseUint(msg.BuilderIndex, 10, 64)
	value, _ := strconv.ParseUint(msg.Value, 10, 64)
	executionPayment, _ := strconv.ParseUint(msg.ExecutionPayment, 10, 64)

	blobs := make([]string, 0, len(msg.BlobKZGCommitments))
	for _, b := range msg.BlobKZGCommitments {
		blobs = append(blobs, normalizeHex(b))
	}

	bid := &types.BidData{
		Slot:                  slot,
		ParentBlockHash:       normalizeHex(msg.ParentBlockHash),
		ParentBlockRoot:       normalizeHex(msg.ParentBlockRoot),
		BlockHash:             normalizeHex(msg.BlockHash),
		PrevRandao:            normalizeHex(msg.PrevRandao),
		FeeRecipient:          normalizeHex(msg.FeeRecipient),
		GasLimit:              gasLimit,
		BuilderIndex:          builderIndex,
		Value:                 value,
		ExecutionPayment:      executionPayment,
		BlobKZGCommitments:    blobs,
		ExecutionRequestsRoot: normalizeHex(msg.ExecutionRequestsRoot),
		Signature:             normalizeHex(raw.Signature),
		ReceivedAt:            time.Now().UnixMilli(),
	}

	select {
	case c.bidCh <- bid:
	default:
		c.log.Warn("Bid channel full, dropping bid")
	}

	c.log.WithFields(logrus.Fields{
		"slot":          slot,
		"builder_index": builderIndex,
		"value_gwei":    value,
	}).Info("Bid received")
}

func normalizeHex(s string) string {
	s = strings.TrimPrefix(s, "0x")
	b, err := hex.DecodeString(s)
	if err != nil {
		return "0x" + s
	}
	return fmt.Sprintf("0x%x", b)
}

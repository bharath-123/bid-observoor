package types

// BidData is the parsed bid sent from Go backend → browser over WebSocket.
type BidData struct {
	Slot                  uint64   `json:"slot"`
	ParentBlockHash       string   `json:"parent_block_hash"`
	ParentBlockRoot       string   `json:"parent_block_root"`
	BlockHash             string   `json:"block_hash"`
	PrevRandao            string   `json:"prev_randao"`
	FeeRecipient          string   `json:"fee_recipient"`
	GasLimit              uint64   `json:"gas_limit"`
	BuilderIndex          uint64   `json:"builder_index"`
	Value                 uint64   `json:"value"`            // Gwei
	ExecutionPayment      uint64   `json:"execution_payment"` // Gwei
	BlobKZGCommitments    []string `json:"blob_kzg_commitments"`
	ExecutionRequestsRoot string   `json:"execution_requests_root"`
	Signature             string   `json:"signature"`
	ReceivedAt            int64    `json:"received_at"` // unix ms
}

// GenesisData is sent to the browser once so it can compute slot times.
type GenesisData struct {
	GenesisTime    int64 `json:"genesis_time"`     // unix seconds
	SecondsPerSlot int   `json:"seconds_per_slot"` // always 12 for mainnet/devnet
}

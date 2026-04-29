// BidWithTiming is built from the JSON the Go backend sends over WebSocket.
export interface BidWithTiming {
  slot: number;
  parentBlockHash: string;
  parentBlockRoot: string;
  blockHash: string;
  prevRandao: string;
  feeRecipient: string;
  gasLimit: number;
  builderIndex: number;
  valueGwei: number;
  executionPayment: number;
  blobKzgCommitments: string[];
  executionRequestsRoot: string;
  signature: string;
  receivedAt: number;  // unix ms
  timeInSlot: number;  // ms from slot start (0–12000)
  valueEth: number;
  id: string;
}

export interface SlotData {
  slot: number;
  bids: BidWithTiming[];
}

export interface GenesisData {
  genesis_time: number;     // unix seconds (snake_case from Go JSON)
  seconds_per_slot: number;
}

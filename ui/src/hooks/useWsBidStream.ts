import { useState, useEffect, useRef } from 'react'
import type { BidWithTiming, SlotData, GenesisData } from '../types'

const MAX_SLOTS = 50

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'error'

// Raw bid shape from Go backend (snake_case JSON).
interface RawBid {
  slot: number
  parent_block_hash: string
  parent_block_root: string
  block_hash: string
  prev_randao: string
  fee_recipient: string
  gas_limit: number
  builder_index: number
  value: number
  execution_payment: number
  blob_kzg_commitments: string[]
  execution_requests_root: string
  signature: string
  received_at: number
}

function randomId(): string {
  return Math.random().toString(36).slice(2, 10)
}

export function useWsBidStream() {
  const [slots, setSlots] = useState<Map<number, SlotData>>(new Map())
  const [genesis, setGenesis] = useState<GenesisData | null>(null)
  const [status, setStatus] = useState<ConnectionStatus>('connecting')

  // Keep genesis in a ref so the onmessage handler always sees the latest value
  // without needing to recreate the WebSocket when genesis arrives.
  const genesisRef = useRef<GenesisData | null>(null)

  useEffect(() => {
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws'
    const ws = new WebSocket(`${proto}://${window.location.host}/ws`)

    ws.onopen = () => setStatus('connected')
    ws.onclose = () => setStatus('disconnected')
    ws.onerror = () => setStatus('error')

    ws.onmessage = (e: MessageEvent) => {
      let msg: { type: string; data: unknown }
      try {
        msg = JSON.parse(e.data as string)
      } catch {
        return
      }

      if (msg.type === 'genesis') {
        const g = msg.data as GenesisData
        genesisRef.current = g
        setGenesis(g)
        return
      }

      if (msg.type === 'bid') {
        const raw = msg.data as RawBid
        const g = genesisRef.current

        let timeInSlot = 0
        if (g) {
          const slotStartMs = (g.genesis_time + raw.slot * g.seconds_per_slot) * 1000
          timeInSlot = Math.max(0, Math.min(raw.received_at - slotStartMs, g.seconds_per_slot * 1000))
        }

        const bid: BidWithTiming = {
          slot: raw.slot,
          parentBlockHash: raw.parent_block_hash,
          parentBlockRoot: raw.parent_block_root,
          blockHash: raw.block_hash,
          prevRandao: raw.prev_randao,
          feeRecipient: raw.fee_recipient,
          gasLimit: raw.gas_limit,
          builderIndex: raw.builder_index,
          valueGwei: raw.value,
          executionPayment: raw.execution_payment,
          blobKzgCommitments: raw.blob_kzg_commitments ?? [],
          executionRequestsRoot: raw.execution_requests_root,
          signature: raw.signature,
          receivedAt: raw.received_at,
          timeInSlot,
          valueEth: raw.value / 1e9,
          id: randomId(),
        }

        setSlots((prev) => {
          const next = new Map(prev)
          if (next.size >= MAX_SLOTS) {
            next.delete(Math.min(...next.keys()))
          }
          const existing = next.get(raw.slot) ?? { slot: raw.slot, bids: [] }
          next.set(raw.slot, { ...existing, bids: [...existing.bids, bid] })
          return next
        })
      }
    }

    return () => ws.close()
  }, []) // single connection for the lifetime of the app

  return { slots, genesis, status }
}

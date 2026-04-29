import { useState, useEffect, useRef } from 'react'
import type { BidWithTiming, SlotData, GenesisData } from '../types'

const SECONDS_PER_SLOT = 12
const DEMO_GENESIS_TIME = Math.floor(Date.now() / 1000) - 12345 * SECONDS_PER_SLOT

export const DEMO_GENESIS: GenesisData = {
  genesis_time: DEMO_GENESIS_TIME,
  seconds_per_slot: SECONDS_PER_SLOT,
}

function randomHex(bytes: number): string {
  return (
    '0x' +
    Array.from({ length: bytes }, () =>
      Math.floor(Math.random() * 256).toString(16).padStart(2, '0')
    ).join('')
  )
}

function randomId(): string {
  return Math.random().toString(36).slice(2, 10)
}

function currentSlot(genesisTime: number): number {
  return Math.floor((Date.now() / 1000 - genesisTime) / SECONDS_PER_SLOT)
}

function makeDemoBid(slot: number, timeInSlot: number, builderIndex: number): BidWithTiming {
  const valueGwei = Math.floor((Math.random() * 0.09 + 0.005) * 1e9)
  return {
    slot,
    parentBlockHash: randomHex(32),
    parentBlockRoot: randomHex(32),
    blockHash: randomHex(32),
    prevRandao: randomHex(32),
    feeRecipient: randomHex(20),
    gasLimit: 30_000_000,
    builderIndex,
    valueGwei,
    executionPayment: Math.floor(valueGwei * 0.05),
    blobKzgCommitments: Array.from({ length: Math.floor(Math.random() * 5) }, () => randomHex(48)),
    executionRequestsRoot: randomHex(32),
    signature: randomHex(96),
    receivedAt: (DEMO_GENESIS_TIME + slot * SECONDS_PER_SLOT) * 1000 + timeInSlot,
    timeInSlot,
    valueEth: valueGwei / 1e9,
    id: randomId(),
  }
}

function seedSlots(genesisTime: number): Map<number, SlotData> {
  const seed = new Map<number, SlotData>()
  const cur = currentSlot(genesisTime)
  for (let s = cur - 9; s < cur; s++) {
    const bids: BidWithTiming[] = Array.from(
      { length: Math.floor(Math.random() * 5) },
      (_, i) => makeDemoBid(s, Math.floor(Math.random() * 8000), (i * 7 + s) % 20)
    )
    if (bids.length > 0) seed.set(s, { slot: s, bids })
  }
  return seed
}

export function useDemoMode(active: boolean) {
  const [slots, setSlots] = useState<Map<number, SlotData>>(() =>
    active ? seedSlots(DEMO_GENESIS_TIME) : new Map()
  )
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    if (!active) {
      setSlots(new Map())
      return
    }

    setSlots(seedSlots(DEMO_GENESIS_TIME))

    timerRef.current = setInterval(() => {
      const slot = currentSlot(DEMO_GENESIS_TIME)
      const slotStart = (DEMO_GENESIS_TIME + slot * SECONDS_PER_SLOT) * 1000
      const timeInSlot = Date.now() - slotStart
      if (timeInSlot < 0 || timeInSlot > SECONDS_PER_SLOT * 1000) return

      if (Math.random() > 0.7) {
        const bid = makeDemoBid(slot, timeInSlot, Math.floor(Math.random() * 20))
        setSlots((prev) => {
          const next = new Map(prev)
          const existing = next.get(slot) ?? { slot, bids: [] }
          next.set(slot, { ...existing, bids: [...existing.bids, bid] })
          return next
        })
      }
    }, 800)

    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [active])

  return slots
}

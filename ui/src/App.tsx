import { useState, useEffect, useMemo } from 'react'
import { useWsBidStream } from './hooks/useWsBidStream'
import { useDemoMode, DEMO_GENESIS } from './hooks/useDemoMode'
import { BidTimingChart } from './components/BidTimingChart'
import { BidDetailPanel } from './components/BidDetailPanel'
import { SlotList } from './components/SlotList'
import type { BidWithTiming } from './types'
import './App.css'

const SECONDS_PER_SLOT = 12

function currentSlotFromGenesis(genesisTime: number): number {
  return Math.floor((Date.now() / 1000 - genesisTime) / SECONDS_PER_SLOT)
}

export default function App() {
  const [demoMode, setDemoMode] = useState(false)
  const [selectedBid, setSelectedBid] = useState<BidWithTiming | null>(null)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 1000)
    return () => clearInterval(t)
  }, [])

  const { slots: liveSlots, genesis: liveGenesis, status } = useWsBidStream()
  const demoSlots = useDemoMode(demoMode)
  const slots = demoMode ? demoSlots : liveSlots
  const genesis = demoMode ? DEMO_GENESIS : liveGenesis

  const currentSlot = genesis ? currentSlotFromGenesis(genesis.genesis_time) : 0

  const [selectedSlot, setSelectedSlot] = useState<number>(0)
  useEffect(() => {
    if (currentSlot > 0 && selectedSlot === 0) setSelectedSlot(currentSlot)
  }, [currentSlot, selectedSlot])

  useEffect(() => {
    if (currentSlot > 0 && selectedSlot > 0 && selectedSlot === currentSlot - 1) {
      setSelectedSlot(currentSlot)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSlot])

  const selectedSlotData = useMemo(
    () => slots.get(selectedSlot) ?? { slot: selectedSlot, bids: [] },
    [slots, selectedSlot]
  )

  useEffect(() => { setSelectedBid(null) }, [selectedSlot])

  const slotProgress = genesis
    ? Math.floor(((Date.now() / 1000 - genesis.genesis_time) % SECONDS_PER_SLOT) * (100 / SECONDS_PER_SLOT))
    : 0

  void tick

  return (
    <div className="app">
      <header className="header">
        <div className="header-brand">
          <span className="header-icon">🔭</span>
          <span className="header-title">Bid Observoor</span>
          {demoMode && <span className="demo-badge">DEMO</span>}
        </div>

        <div className="header-controls">
          <button
            className={`btn-demo${demoMode ? ' btn-demo--active' : ''}`}
            onClick={() => setDemoMode((v) => !v)}
          >
            {demoMode ? 'Exit Demo' : 'Demo'}
          </button>

          <div className={`status-pill status-pill--${demoMode ? 'demo' : status}`}>
            <span className="status-dot" />
            {demoMode ? 'demo' : status}
          </div>

          {currentSlot > 0 && (
            <div className="slot-ticker">
              <span className="slot-ticker-label">slot</span>
              <span className="slot-ticker-value">{currentSlot.toLocaleString()}</span>
              <div className="slot-progress-bar">
                <div className="slot-progress-fill" style={{ width: `${slotProgress}%` }} />
              </div>
            </div>
          )}
        </div>
      </header>

      <div className="body">
        <aside className="sidebar">
          <SlotList
            slots={slots}
            currentSlot={currentSlot || selectedSlot}
            selectedSlot={selectedSlot}
            onSelectSlot={setSelectedSlot}
          />
        </aside>

        <main className="main">
          <div className="slot-heading">
            <button
              className="slot-nav-btn"
              onClick={() => setSelectedSlot((s) => s - 1)}
              disabled={selectedSlot <= 0}
            >
              ◄
            </button>
            <div className="slot-heading-text">
              <span className="slot-heading-label">Slot</span>
              <span className="slot-heading-number">{selectedSlot.toLocaleString()}</span>
              {selectedSlot === currentSlot && (
                <span className="slot-heading-current">current</span>
              )}
            </div>
            <span className="slot-heading-count">
              {selectedSlotData.bids.length} bid{selectedSlotData.bids.length !== 1 ? 's' : ''}
            </span>
            <button
              className="slot-nav-btn"
              onClick={() => setSelectedSlot((s) => s + 1)}
              disabled={selectedSlot >= currentSlot}
            >
              ►
            </button>
          </div>

          <div className="chart-card">
            <BidTimingChart
              bids={selectedSlotData.bids}
              selectedBid={selectedBid}
              onSelectBid={setSelectedBid}
              slot={selectedSlot}
            />
          </div>

          {selectedSlotData.bids.length > 0 && (
            <div className="legend">
              {Array.from(new Set(selectedSlotData.bids.map((b) => b.builderIndex))).map((idx) => {
                const colors = [
                  '#58a6ff','#3fb950','#d2a8ff','#ffa657','#ff7b72',
                  '#79c0ff','#56d364','#bc8cff','#ffb547','#e06c75',
                ]
                const color = colors[idx % colors.length]
                return (
                  <span key={idx} className="legend-item">
                    <span className="legend-dot" style={{ background: color }} />
                    Builder #{idx}
                  </span>
                )
              })}
            </div>
          )}

          <BidDetailPanel bid={selectedBid} />
        </main>
      </div>
    </div>
  )
}

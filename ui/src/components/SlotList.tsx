import type { SlotData } from '../types'

interface Props {
  slots: Map<number, SlotData>
  currentSlot: number
  selectedSlot: number
  onSelectSlot: (slot: number) => void
}

export function SlotList({ slots, currentSlot, selectedSlot, onSelectSlot }: Props) {
  // Show currentSlot down to currentSlot-19, newest first
  const slotRange = Array.from({ length: 20 }, (_, i) => currentSlot - i)

  return (
    <div className="slot-list">
      <div className="slot-list-header">Recent Slots</div>
      <div className="slot-list-items">
        {slotRange.map((slot) => {
          const data = slots.get(slot)
          const count = data?.bids.length ?? 0
          const isSelected = slot === selectedSlot
          const isCurrent = slot === currentSlot

          return (
            <button
              key={slot}
              className={`slot-item${isSelected ? ' slot-item--selected' : ''}${count === 0 ? ' slot-item--empty' : ''}`}
              onClick={() => onSelectSlot(slot)}
            >
              <span className="slot-number">
                {isCurrent && <span className="slot-live-dot" title="current slot" />}
                {slot.toLocaleString()}
              </span>
              <span className={`slot-bid-count${count > 0 ? ' slot-bid-count--has-bids' : ''}`}>
                {count > 0 ? `${count} bid${count !== 1 ? 's' : ''}` : '—'}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

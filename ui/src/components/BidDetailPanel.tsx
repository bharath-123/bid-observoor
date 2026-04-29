import type { BidWithTiming } from '../types'

function shortHex(hex: string, chars = 8): string {
  if (!hex || hex === '0x') return '—'
  return hex.slice(0, 2 + chars) + '…' + hex.slice(-4)
}

interface RowProps {
  label: string
  value: string
  mono?: boolean
  accent?: string
}

function Row({ label, value, mono = false, accent }: RowProps) {
  return (
    <div className="detail-row">
      <span className="detail-label">{label}</span>
      <span className={`detail-value${mono ? ' mono' : ''}`} style={accent ? { color: accent } : {}}>
        {value}
      </span>
    </div>
  )
}

const BUILDER_COLORS = [
  '#58a6ff','#3fb950','#d2a8ff','#ffa657','#ff7b72',
  '#79c0ff','#56d364','#bc8cff','#ffb547','#e06c75',
  '#4ec9b0','#ce9178','#9cdcfe','#c586c0','#dcdcaa',
  '#4fc1ff','#f44747','#b5cea8','#608b4e','#569cd6',
]

interface Props {
  bid: BidWithTiming | null
}

export function BidDetailPanel({ bid }: Props) {
  if (!bid) {
    return (
      <div className="detail-panel detail-empty">
        <span className="detail-empty-text">Click a bid on the chart to inspect it</span>
      </div>
    )
  }

  const builderColor = BUILDER_COLORS[bid.builderIndex % BUILDER_COLORS.length]
  const receivedDate = new Date(bid.receivedAt)
  const timeStr =
    receivedDate.toLocaleTimeString([], { hour12: false }) +
    '.' +
    String(receivedDate.getMilliseconds()).padStart(3, '0')

  return (
    <div className="detail-panel">
      <div className="detail-header">
        <span className="detail-title">Bid Details</span>
        <span className="detail-slot-badge">Slot {bid.slot.toLocaleString()}</span>
      </div>

      <div className="detail-section">
        <div className="detail-section-title">Economics</div>
        <Row label="Bid Value" value={`${bid.valueEth.toFixed(8)} ETH`} accent="#3fb950" />
        <Row label="Execution Payment" value={`${(bid.executionPayment / 1e9).toFixed(8)} ETH`} />
        <Row label="Gas Limit" value={bid.gasLimit.toLocaleString()} />
        <Row
          label="Blob Commitments"
          value={
            bid.blobKzgCommitments.length > 0
              ? `${bid.blobKzgCommitments.length} blob${bid.blobKzgCommitments.length !== 1 ? 's' : ''}`
              : 'None'
          }
        />
      </div>

      <div className="detail-section">
        <div className="detail-section-title">Identity</div>
        <Row label="Builder Index" value={`#${bid.builderIndex}`} accent={builderColor} />
        <Row label="Fee Recipient" value={shortHex(bid.feeRecipient, 10)} mono />
        <Row label="Received At" value={timeStr} />
        <Row label="Time in Slot" value={`${(bid.timeInSlot / 1000).toFixed(3)}s`} />
      </div>

      <div className="detail-section">
        <div className="detail-section-title">Hashes</div>
        <Row label="Block Hash" value={shortHex(bid.blockHash)} mono />
        <Row label="Parent Block Hash" value={shortHex(bid.parentBlockHash)} mono />
        <Row label="Parent Block Root" value={shortHex(bid.parentBlockRoot)} mono />
        <Row label="Prev Randao" value={shortHex(bid.prevRandao)} mono />
        <Row label="Exec Requests Root" value={shortHex(bid.executionRequestsRoot)} mono />
      </div>

      <div className="detail-section">
        <div className="detail-section-title">Signature</div>
        <div className="detail-sig mono">{shortHex(bid.signature, 20)}</div>
      </div>

      <details className="detail-raw">
        <summary>Raw JSON</summary>
        <pre>{JSON.stringify(bid, null, 2)}</pre>
      </details>

      <div className="detail-copy-hint">
        <span className="copy-link" onClick={() => navigator.clipboard.writeText(bid.blockHash)}>
          Copy block hash
        </span>
        <span className="copy-link" onClick={() => navigator.clipboard.writeText(JSON.stringify(bid, null, 2))}>
          Copy JSON
        </span>
      </div>
    </div>
  )
}

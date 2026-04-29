import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts'
import type { BidWithTiming } from '../types'

const BUILDER_COLORS = [
  '#58a6ff', '#3fb950', '#d2a8ff', '#ffa657', '#ff7b72',
  '#79c0ff', '#56d364', '#bc8cff', '#ffb547', '#e06c75',
  '#4ec9b0', '#ce9178', '#9cdcfe', '#c586c0', '#dcdcaa',
  '#4fc1ff', '#f44747', '#b5cea8', '#608b4e', '#569cd6',
]

function builderColor(index: number): string {
  return BUILDER_COLORS[index % BUILDER_COLORS.length]
}

interface ChartPoint {
  timeInSlot: number
  valueEth: number
  bid: BidWithTiming
}

interface CustomDotProps {
  cx?: number
  cy?: number
  payload?: ChartPoint
  selectedId?: string
  onSelect: (bid: BidWithTiming) => void
}

function CustomDot({ cx, cy, payload, selectedId, onSelect }: CustomDotProps) {
  if (cx === undefined || cy === undefined || !payload) return null
  const idx = payload.bid.builderIndex
  const color = builderColor(idx)
  const isSelected = selectedId === payload.bid.id
  return (
    <g
      onClick={() => onSelect(payload.bid)}
      style={{ cursor: 'pointer' }}
    >
      {isSelected && (
        <circle cx={cx} cy={cy} r={11} fill="none" stroke={color} strokeWidth={2} opacity={0.5} />
      )}
      <circle
        cx={cx}
        cy={cy}
        r={isSelected ? 7 : 5}
        fill={color}
        stroke={isSelected ? '#fff' : 'rgba(255,255,255,0.2)'}
        strokeWidth={isSelected ? 2 : 1}
      />
    </g>
  )
}

interface TooltipPayloadEntry {
  payload?: ChartPoint
}

function CustomTooltip({ active, payload }: { active?: boolean; payload?: TooltipPayloadEntry[] }) {
  if (!active || !payload?.length) return null
  const point = payload[0].payload
  if (!point) return null
  const idx = point.bid.builderIndex
  return (
    <div className="chart-tooltip">
      <div className="tooltip-row">
        <span className="tooltip-label">Builder</span>
        <span className="tooltip-value" style={{ color: builderColor(idx) }}>
          #{idx}
        </span>
      </div>
      <div className="tooltip-row">
        <span className="tooltip-label">Value</span>
        <span className="tooltip-value">{point.valueEth.toFixed(6)} ETH</span>
      </div>
      <div className="tooltip-row">
        <span className="tooltip-label">Time</span>
        <span className="tooltip-value">{(point.timeInSlot / 1000).toFixed(2)}s</span>
      </div>
      <div className="tooltip-hint">Click for full details</div>
    </div>
  )
}

interface Props {
  bids: BidWithTiming[]
  selectedBid: BidWithTiming | null
  onSelectBid: (bid: BidWithTiming) => void
  slot: number
}

export function BidTimingChart({ bids, selectedBid, onSelectBid, slot }: Props) {
  const data: ChartPoint[] = bids.map((b) => ({
    timeInSlot: b.timeInSlot,
    valueEth: b.valueEth,
    bid: b,
  }))

  const now = Date.now()
  const slotProgress = Math.min(12000, Math.max(0, now % (12 * 1000)))
  const showProgress = bids.length > 0 || slotProgress > 0

  const maxVal = data.length > 0 ? Math.max(...data.map((d) => d.valueEth)) : 0.1
  const yMax = maxVal * 1.3

  return (
    <div className="chart-wrapper">
      {bids.length === 0 ? (
        <div className="chart-empty">No bids recorded for slot {slot}</div>
      ) : null}
      <ResponsiveContainer width="100%" height={300}>
        <ScatterChart margin={{ top: 20, right: 30, bottom: 30, left: 20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#21262d" />
          <XAxis
            dataKey="timeInSlot"
            type="number"
            domain={[0, 12000]}
            ticks={[0, 2000, 4000, 6000, 8000, 10000, 12000]}
            tickFormatter={(v: number) => `${v / 1000}s`}
            stroke="#8b949e"
            tick={{ fill: '#8b949e', fontSize: 12 }}
            label={{
              value: 'Time in slot',
              position: 'insideBottom',
              offset: -15,
              fill: '#8b949e',
              fontSize: 12,
            }}
          />
          <YAxis
            dataKey="valueEth"
            type="number"
            domain={[0, yMax || 0.1]}
            tickFormatter={(v: number) => v.toFixed(4)}
            stroke="#8b949e"
            tick={{ fill: '#8b949e', fontSize: 11 }}
            label={{
              value: 'ETH',
              angle: -90,
              position: 'insideLeft',
              offset: 10,
              fill: '#8b949e',
              fontSize: 12,
            }}
            width={65}
          />
          <Tooltip
            content={<CustomTooltip />}
            cursor={{ strokeDasharray: '3 3', stroke: '#30363d' }}
          />
          {showProgress && (
            <ReferenceLine
              x={slotProgress}
              stroke="#58a6ff"
              strokeDasharray="4 2"
              strokeOpacity={0.4}
              label={{ value: 'now', fill: '#58a6ff', fontSize: 10, opacity: 0.6 }}
            />
          )}
          <Scatter
            data={data}
            shape={(props: object) => (
              <CustomDot
                {...(props as CustomDotProps)}
                selectedId={selectedBid?.id}
                onSelect={onSelectBid}
              />
            )}
          />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  )
}

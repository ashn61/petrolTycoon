// Clickable SVG map of Turkey's 81 provinces, plus a schematic of one district's 20 plots.

import { memo } from 'react';
import { MAP_VIEW, PROVINCE_SHAPES } from './turkeyShapes';
import { PROVINCES, PROVINCE_MAP, GRID_W, SLOTS, cellPos, districtLayout } from '../game/world/turkey';
import { CHAINS } from '../game/config/chains';
import type { RegionConfig } from '../game/config/regions';

const REGION_TINT = ['#3f6212', '#4d7c0f', '#65a30d', '#a16207', '#166534', '#78716c', '#b45309'];

export const TurkeyMap = memo(function TurkeyMap({
  selected,
  owned,
  onSelect,
  className = '',
}: {
  selected: number | null;
  /** plates where the player has stations */
  owned?: Set<number>;
  onSelect: (plate: number) => void;
  className?: string;
}) {
  const sel = selected != null ? PROVINCE_SHAPES[selected] : null;
  return (
    <svg viewBox={`${MAP_VIEW.x} ${MAP_VIEW.y} ${MAP_VIEW.w} ${MAP_VIEW.h}`} className={`w-full select-none ${className}`} role="img" aria-label="Türkiye haritası">
      <rect x={MAP_VIEW.x} y={MAP_VIEW.y} width={MAP_VIEW.w} height={MAP_VIEW.h} fill="#0c2a43" rx={10} />
      {PROVINCES.map((p) => {
        const shape = PROVINCE_SHAPES[p.plate];
        if (!shape) return null;
        const mine = owned?.has(p.plate);
        const isSel = p.plate === selected;
        return (
          <path
            key={p.plate}
            d={shape[0]}
            fill={isSel ? '#f59e0b' : mine ? '#fbbf24' : REGION_TINT[p.regionIdx]}
            fillOpacity={isSel ? 1 : mine ? 0.85 : 0.75}
            stroke={isSel ? '#fff7ed' : '#0f172a'}
            strokeWidth={isSel ? 1.6 : 0.6}
            className="cursor-pointer transition-[fill-opacity] hover:fill-opacity-100"
            onClick={() => onSelect(p.plate)}
          >
            <title>{`${p.plate} ${p.name} — ${p.pop.toLocaleString('tr-TR')} kişi`}</title>
          </path>
        );
      })}
      {owned &&
        [...owned].map((plate) => {
          const s = PROVINCE_SHAPES[plate];
          return s ? <circle key={plate} cx={s[1]} cy={s[2]} r={4.5} fill="#f59e0b" stroke="#0f172a" strokeWidth={1.2} /> : null;
        })}
      {sel && selected != null && (
        <g pointerEvents="none">
          <text x={sel[1]} y={sel[2] - 8} textAnchor="middle" fontSize="15" fontWeight="800" fill="#0f172a" stroke="#fff7ed" strokeWidth="3.5" paintOrder="stroke">
            {PROVINCE_MAP.get(selected)?.name}
          </text>
        </g>
      )}
    </svg>
  );
});

const THEME_FILL: Record<string, string> = {
  coast: '#0e7490',
  forest: '#166534',
  lake: '#1d4ed8',
  village: '#854d0e',
  suburban: '#0369a1',
  city: '#b45309',
  industrial: '#475569',
  highway: '#6d28d9',
};

/** Schematic of a district: the plot grid with roads, sea and lake; colour = owner. */
export function DistrictGrid({
  district,
  regions,
  owners,
  mine,
  selected,
  onSelect,
}: {
  district: number;
  regions: RegionConfig[];
  owners: (string | null)[];
  mine: Set<string>;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const L = districtLayout(district);
  const W = 300;
  const cw = W / GRID_W;
  const ch = 56;
  const top = L.coastal ? 26 : 8;
  const H = top + ch * (SLOTS / GRID_W) + 8;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="İlçe haritası">
      <rect width={W} height={H} rx={10} fill="#1c2a1a" />
      {L.coastal && (
        <path d={`M0 0 H${W} V${top - 6} ${Array.from({ length: 16 }, (_, i) => `L${W - i * 20} ${top - 6 + Math.sin(i * 1.3) * 3}`).join(' ')} L0 ${top - 6} Z`} fill="#1f78b4" />
      )}
      {/* roads */}
      {Array.from({ length: SLOTS / GRID_W }, (_, row) => (
        <rect key={`r${row}`} x={0} y={top + row * ch + ch * 0.66} width={W} height={3} fill="#475569" />
      ))}
      {Array.from({ length: GRID_W - 1 }, (_, k) => (
        <rect key={`a${k}`} x={(k + 1) * cw - 1.5} y={L.coastal ? top + ch * 0.66 : 0} width={3} height={H} fill="#475569" />
      ))}
      {L.lake && (() => {
        const lc = L.cells.find((c) => c.kind === 'lake')!;
        return <ellipse cx={lc.col * cw + cw / 2} cy={top + lc.row * ch + ch + 10} rx={cw * 0.32} ry={12} fill="#1f78b4" />;
      })()}
      {regions.map((r) => {
        const { col, row } = cellPos(r.index);
        const x = col * cw + 4;
        const y = top + row * ch + 4;
        const own = mine.has(r.id);
        const chain = CHAINS.find((c) => c.id === owners[r.index]);
        const sel = selected === r.id;
        const fill = sel ? '#f59e0b' : own ? '#f59e0bcc' : chain ? `${chain.color}66` : `${THEME_FILL[r.theme]}88`;
        return (
          <g key={r.id} className="cursor-pointer" onClick={() => onSelect(r.id)}>
            <rect x={x} y={y} width={cw - 8} height={ch - 12} rx={6} fill={fill} stroke={sel ? '#fff' : own ? '#fbbf24' : chain ? chain.color : '#cbd5e1'} strokeWidth={sel || own ? 2 : 1} strokeDasharray={own || chain ? '' : '3 2'} />
            <text x={x + (cw - 8) / 2} y={y + 15} textAnchor="middle" fontSize="12">{r.icon}</text>
            <text x={x + (cw - 8) / 2} y={y + 27} textAnchor="middle" fontSize="7.2" fontWeight="700" fill={sel ? '#1f2937' : '#f8fafc'}>{r.short}</text>
            <text x={x + (cw - 8) / 2} y={y + 37} textAnchor="middle" fontSize="6.4" fontWeight="600" fill={sel ? '#1f2937' : own ? '#fde68a' : chain ? '#fecaca' : '#86efac'}>
              {own ? 'Senin' : chain ? chain.short : `${Math.round(r.cost / 1000)}B ₺`}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

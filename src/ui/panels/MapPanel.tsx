import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useGame } from '../../game/store';
import { CELL, FILLER_CELLS, REGIONS, type RegionConfig } from '../../game/config/regions';
import { regionAvailability } from '../../game/systems/stations';
import { buyoutAvailability } from '../../game/systems/rivals';
import { STRATEGY, rivalOf } from '../../game/config/rivals';
import { pumpCount, tankCapacity, levelOf } from '../../game/derived';
import { FUEL_TYPES } from '../../game/types';
import { Button, Card, num, tl } from '../kit';
import { Icon } from '../icons';
import { LAKE, coastZ, roads } from '../../game/world/geo';

const THEME_COLOR: Record<string, string> = {
  coast: '#7dd3fc',
  forest: '#4ade80',
  lake: '#60a5fa',
  village: '#a3a14a',
  suburban: '#38bdf8',
  city: '#f59e0b',
  industrial: '#94a3b8',
  highway: '#a78bfa',
};

const ROAD_PATHS = roads().map((r) => ({
  id: r.id,
  lane: r.kind === 'lane',
  d: r.pts.filter((_, i) => i % 3 === 0 || i === r.pts.length - 1).map((p, i) => `${i ? 'L' : 'M'}${(150 + (p.x / CELL) * 100).toFixed(1)} ${(150 + (p.z / CELL) * 100).toFixed(1)}`).join(' '),
}));

/** Top-down map of the 3x3 region grid and its road network. */
function RouteMap({ selected, onSelect }: { selected: string; onSelect: (id: string) => void }) {
  const owned = useGame(useShallow((s) => s.company.stations.map((x) => x.regionId)));
  const active = useGame((s) => s.game.regionId);
  const rivalMap = useGame(useShallow((s) => Object.fromEntries(s.company.rivals.filter((r) => !r.out).flatMap((r) => r.regions.map((g) => [g, `${r.color}|${r.short}`])))));
  const S = 100; // svg units per cell
  const px = (x: number) => 150 + (x / CELL) * S;
  const pz = (z: number) => 150 + (z / CELL) * S;
  return (
    <svg viewBox="0 0 300 300" className="mx-auto w-full max-w-xs rounded-xl bg-[#3f6b3a]">
      {/* sea along the north */}
      <path d={`M0 0 L300 0 ${Array.from({ length: 31 }, (_, i) => `L${300 - i * 10} ${pz(coastZ(((300 - i * 10 - 150) / S) * CELL))}`).join(' ')} Z`} fill="#2b7bb9" />
      <ellipse cx={150 + (LAKE.x / CELL) * 100} cy={150 + (LAKE.z / CELL) * 100} rx={(LAKE.r / CELL) * 100} ry={(LAKE.r / CELL) * 100} fill="#2b7bb9" />
      {FILLER_CELLS.map((c) => (
        <g key={`${c.x},${c.z}`}>
          {c.theme === 'lake' ? (
            <ellipse cx={px(LAKE.x)} cy={pz(LAKE.z)} rx={(LAKE.r / CELL) * S} ry={(LAKE.r / CELL) * S} fill="#2b7bb9" />
          ) : (
            [0, 1, 2, 3, 4].map((i) => <circle key={i} cx={px(c.x) - 30 + ((i * 37) % 60)} cy={pz(c.z) - 22 + ((i * 23) % 40)} r={6} fill={c.theme === 'forest' ? '#2f5a2b' : c.theme === 'coast' ? '#d6b98a' : '#5b7f2e'} opacity={0.7} />)
          )}
          <text x={px(c.x)} y={pz(c.z) + 32} textAnchor="middle" fontSize="8" fontWeight="700" fill="#e2e8f0" opacity={0.85}>
            {c.name}
          </text>
        </g>
      ))}
      {/* roads */}
      {ROAD_PATHS.map((r) => (
        <path key={r.id} d={r.d} fill="none" stroke="#1f2937" strokeWidth={r.lane ? 3.5 : 7} strokeLinejoin="round" />
      ))}
      {ROAD_PATHS.filter((r) => !r.lane).map((r) => (
        <path key={`d${r.id}`} d={r.d} fill="none" stroke="#e5e7eb" strokeWidth={0.8} strokeDasharray="5 5" />
      ))}
      {REGIONS.map((r) => {
        const x = px(r.originX);
        const y = pz(r.originZ);
        const own = owned.includes(r.id);
        const sel = selected === r.id;
        const [rivalColor, rivalName] = rivalMap[r.id]?.split('|') ?? [];
        return (
          <g key={r.id} onClick={() => onSelect(r.id)} style={{ cursor: 'pointer' }}>
            <rect x={x - 38} y={y - 36} width={76} height={60} rx={9} fill={sel ? '#f59e0b' : rivalColor ? `${rivalColor}55` : '#0f172ae6'} stroke={rivalColor ?? THEME_COLOR[r.theme]} strokeWidth={own || rivalColor ? 3 : 1.5} strokeDasharray={own || rivalColor ? '' : '4 3'} />
            <text x={x} y={y - 15} textAnchor="middle" fontSize="16">{r.icon}</text>
            <text x={x} y={y + 1} textAnchor="middle" fontSize="10" fontWeight="800" fill={sel ? '#0f172a' : '#f1f5f9'}>{r.short}</text>
            {own ? (
              <g>
                <circle cx={x + 30} cy={y - 30} r={9} fill={active === r.id ? '#22c55e' : '#0f766e'} stroke="#0f172a" strokeWidth={1.5} />
                <text x={x + 30} y={y - 26.5} textAnchor="middle" fontSize="10">⛽</text>
              </g>
            ) : null}
            <text x={x} y={y + 15} textAnchor="middle" fontSize="8.5" fontWeight="600" fill={sel ? '#1f2937' : own ? '#4ade80' : rivalColor ? '#fecaca' : '#cbd5e1'}>
              {own ? 'Sahipsin' : rivalName ? `Rakip: ${rivalName}` : `${(r.cost / 1000).toFixed(0)}B ₺ · Sv.${r.level}`}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function OwnedCard({ region }: { region: RegionConfig }) {
  const v = useGame((s) => {
    const st = s.company.stations.find((x) => x.regionId === region.id);
    return st ? s.views[st.stationId] : null;
  });
  const activeId = useGame((s) => s.company.activeStation);
  const switchTo = useGame((s) => s.switchStation);
  const open = useGame((s) => s.openPanel);
  if (!v) return null;
  const low = FUEL_TYPES.filter((f) => (f !== 'lpg' || v.upgrades.lpg_unit) && v.fuels[f].stock < tankCapacity(v, f) * 0.15);
  const isActive = activeId === v.stationId;
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          {region.icon} {v.stationName}
          {isActive && <span className="rounded bg-emerald-600 px-1.5 text-[10px]">Aktif</span>}
        </span>
      }
      right={<span className="text-[11px] text-slate-400">{region.name}</span>}
    >
      <div className="grid grid-cols-4 gap-1.5 text-center">
        {[
          ['Bugün ciro', tl(v.dayRevenue)],
          ['Müşteri', num(v.dayCustomers)],
          ['Pompa', String(pumpCount(v))],
          ['Memnun.', `%${Math.round(v.satisfaction)}`],
        ].map(([l, val]) => (
          <div key={l} className="rounded-md bg-slate-900/60 px-1 py-1.5">
            <div className="text-[9px] uppercase text-slate-400">{l}</div>
            <div className="text-xs font-bold tabular-nums">{val}</div>
          </div>
        ))}
      </div>
      {low.length > 0 && <div className="mt-2 text-[11px] text-rose-300">⚠️ Düşük stok: {low.map((f) => f.toUpperCase()).join(', ')}</div>}
      <div className="mt-2 flex gap-2">
        <Button small variant={isActive ? 'secondary' : 'primary'} onClick={() => switchTo(v.stationId)}>
          {isActive ? 'Kameraya getir' : 'Bu istasyona geç'}
        </Button>
        <Button small variant="secondary" onClick={() => { switchTo(v.stationId); open('istasyon'); }}>Yönet</Button>
      </div>
    </Card>
  );
}

function BuyCard({ region }: { region: RegionConfig }) {
  const av = useGame(useShallow((s) => regionAvailability(s.company, region.id)));
  const level = useGame((s) => levelOf(s.company.xp));
  const company = useGame((s) => s.company.companyName);
  const buy = useGame((s) => s.buyStation);
  const [confirm, setConfirm] = useState(false);
  const [name, setName] = useState('');
  return (
    <Card title={`${region.icon} ${region.name}`} right={<span className="text-sm font-bold text-amber-300">{tl(region.cost)}</span>}>
      <div className="text-xs text-slate-300">{region.description}</div>
      <div className="mt-2 flex flex-wrap gap-1">
        {region.traits.map((t) => (
          <span key={t} className="rounded-full bg-slate-900/70 px-2 py-0.5 text-[10px] text-sky-300">{t}</span>
        ))}
        <span className={`rounded-full px-2 py-0.5 text-[10px] ${level >= region.level ? 'bg-emerald-900/60 text-emerald-300' : 'bg-rose-900/50 text-rose-300'}`}>Seviye {region.level}</span>
      </div>
      <div className="mt-2 text-[11px] text-slate-400">Fiyata arsa + 2 pompalı temel istasyon + küçük market dahildir. Tanklara 2.000 L benzin/motorin konur.</div>
      {confirm ? (
        <div className="mt-2 space-y-2">
          <input
            value={name}
            maxLength={32}
            placeholder={`${company} ${region.short}`}
            onChange={(e) => setName(e.target.value)}
            className="h-9 w-full rounded-lg border border-slate-600 bg-slate-900 px-2 text-sm outline-none focus:border-amber-500"
          />
          <div className="flex gap-2">
            <Button variant="success" onClick={() => { if (buy(region.id, name)) setConfirm(false); }}>Satın al ve kur</Button>
            <Button variant="ghost" onClick={() => setConfirm(false)}>Vazgeç</Button>
          </div>
        </div>
      ) : (
        <Button className="mt-2" disabled={!av.ok} onClick={() => setConfirm(true)}>{av.ok ? 'İstasyon kur' : av.reason}</Button>
      )}
    </Card>
  );
}

function BuyoutCard({ region }: { region: RegionConfig }) {
  const rival = useGame((s) => rivalOf(s.company, region.id));
  const av = useGame(useShallow((s) => buyoutAvailability(s.company, region.id)));
  const company = useGame((s) => s.company.companyName);
  const acquire = useGame((s) => s.acquireRival);
  const [confirm, setConfirm] = useState(false);
  const [name, setName] = useState('');
  if (!rival) return null;
  const st = STRATEGY[rival.strategy];
  const last = rival.regions.length === 1;
  return (
    <Card
      title={<span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: rival.color }} />{region.icon} {region.name}</span>}
      right={<span className="text-sm font-bold text-rose-300">{av.price != null ? tl(av.price) : ''}</span>}
    >
      <div className="text-xs text-slate-300">
        Bu bölgede <b style={{ color: rival.color }}>{rival.name}</b> istasyonu çalışıyor ({st.label} strateji). Aynı yol üzerindeki komşu istasyonlarının müşterilerini paylaşıyor.
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        {region.traits.map((t) => (
          <span key={t} className="rounded-full bg-slate-900/70 px-2 py-0.5 text-[10px] text-sky-300">{t}</span>
        ))}
      </div>
      <div className="mt-2 text-[11px] text-slate-400">
        Satın alma teklifi: arsa değerinin {last ? '2 katı (rakibin son istasyonu — piyasadan çekilir)' : '~1,5 katı'}. İstasyon çalışır halde, tanklar dolu ve müşteri itibarıyla birlikte devralınır.
      </div>
      {confirm ? (
        <div className="mt-2 space-y-2">
          <input
            value={name}
            maxLength={32}
            placeholder={`${company} ${region.short}`}
            onChange={(e) => setName(e.target.value)}
            className="h-9 w-full rounded-lg border border-slate-600 bg-slate-900 px-2 text-sm outline-none focus:border-amber-500"
          />
          <div className="flex gap-2">
            <Button variant="success" onClick={() => { if (acquire(region.id, name)) setConfirm(false); }}>Teklifi gönder ve devral</Button>
            <Button variant="ghost" onClick={() => setConfirm(false)}>Vazgeç</Button>
          </div>
        </div>
      ) : (
        <Button className="mt-2" disabled={!av.ok} onClick={() => setConfirm(true)}>{av.ok ? 'Satın alma teklifi ver' : av.reason}</Button>
      )}
    </Card>
  );
}

export function MapPanel() {
  const activeRegion = useGame((s) => s.game.regionId);
  const ownedIds = useGame(useShallow((s) => s.company.stations.map((x) => x.regionId)));
  const [sel, setSel] = useState<string>(activeRegion);
  const region = REGIONS.find((r) => r.id === sel) ?? REGIONS[2];
  const rivalHere = useGame((s) => !!rivalOf(s.company, region.id));
  const total = useGame(useShallow((s) => ({
    rev: s.company.stations.reduce((a, x) => a + x.dayRevenue, 0),
    cust: s.company.stations.reduce((a, x) => a + x.dayCustomers, 0),
  })));
  return (
    <div className="space-y-3">
      <Card title={<span className="flex items-center gap-2"><Icon name="map" className="h-4 w-4" /> Bölgeler</span>} right={<span className="text-[11px] text-slate-400">{ownedIds.length} / {REGIONS.length} istasyon</span>}>
        <RouteMap selected={sel} onSelect={setSel} />
        <div className="mt-1 grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-md bg-slate-900/60 p-2">Zincir cirosu (bugün): <b className="tabular-nums text-sky-300">{tl(total.rev)}</b></div>
          <div className="rounded-md bg-slate-900/60 p-2">Toplam müşteri: <b className="tabular-nums">{num(total.cust)}</b></div>
        </div>
      </Card>
      {ownedIds.includes(region.id) ? <OwnedCard region={region} /> : rivalHere ? <BuyoutCard region={region} /> : <BuyCard region={region} />}
      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">İstasyonların</div>
      {REGIONS.filter((r) => ownedIds.includes(r.id) && r.id !== region.id).map((r) => (
        <OwnedCard key={r.id} region={r} />
      ))}
    </div>
  );
}

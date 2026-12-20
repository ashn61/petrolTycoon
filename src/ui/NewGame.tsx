// Start screen: pick a province and district on the map of Turkey, name the company, start.
// Also hosts the district picker reused by the map menu.

import { useMemo, useState } from 'react';
import { useGame } from '../game/store';
import { CHAINS } from '../game/config/chains';
import { regionOf } from '../game/config/regions';
import { startPlot } from '../game/initialState';
import { DISTRICTS, DISTRICT_MAP, PROVINCES, PROVINCE_MAP, defaultOwners, districtLabel, districtOfSlot, districtProfile, slotId } from '../game/world/turkey';
import { TurkeyMap } from './TurkeyMap';
import { Button, num } from './kit';

const trLower = (s: string) => s.toLocaleLowerCase('tr');
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'tr');
const PROVINCES_SORTED = [...PROVINCES].sort(byName);

/** Free plots of a district at the start of the game. */
const freePlots = (d: number) => defaultOwners(d).filter((o) => !o).length;

export function DistrictPicker({ value, onChange, owned = [], compact = false }: { value: number; onChange: (d: number) => void; owned?: string[]; compact?: boolean }) {
  const plate = DISTRICT_MAP.get(value)?.plate ?? 6;
  const [q, setQ] = useState('');
  const ownedPlates = useMemo(() => new Set(owned.map((g) => DISTRICT_MAP.get(districtOfSlot(g))?.plate ?? 0)), [owned]);
  const ownedDistricts = useMemo(() => new Set(owned.map((g) => districtOfSlot(g))), [owned]);
  const province = PROVINCE_MAP.get(plate)!;
  const list = useMemo(() => province.districts.map((id) => DISTRICT_MAP.get(id)!).sort((a, b) => b.pop - a.pop), [province]);
  const results = useMemo(() => {
    const k = trLower(q.trim());
    if (k.length < 2) return [];
    return DISTRICTS.filter((d) => trLower(d.name).includes(k) || trLower(PROVINCE_MAP.get(d.plate)!.name).startsWith(k))
      .sort((a, b) => b.pop - a.pop)
      .slice(0, 8);
  }, [q]);
  const pickProvince = (p: number) => {
    const biggest = [...PROVINCE_MAP.get(p)!.districts].sort((a, b) => DISTRICT_MAP.get(b)!.pop - DISTRICT_MAP.get(a)!.pop)[0];
    onChange(biggest);
  };
  return (
    <div className="space-y-2">
      <TurkeyMap selected={plate} owned={ownedPlates} onSelect={pickProvince} />
      <div className="relative">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="🔎 İl veya ilçe ara (ör. Kadıköy, Bodrum, Van)"
          className="h-9 w-full rounded-lg border border-slate-600 bg-slate-900 px-3 text-sm outline-none focus:border-amber-500"
        />
        {results.length > 0 && (
          <div className="absolute inset-x-0 top-10 z-10 max-h-64 overflow-y-auto rounded-lg border border-slate-600 bg-slate-900 shadow-xl">
            {results.map((d) => (
              <button
                key={d.id}
                type="button"
                className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-slate-700"
                onClick={() => {
                  onChange(d.id);
                  setQ('');
                }}
              >
                <span>{districtLabel(d.id)}</span>
                <span className="text-[11px] text-slate-400">{num(d.pop)} kişi</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="flex gap-2">
        <select
          value={plate}
          onChange={(e) => pickProvince(Number(e.target.value))}
          className="h-9 min-w-0 flex-1 rounded-lg border border-slate-600 bg-slate-900 px-2 text-sm outline-none focus:border-amber-500"
          aria-label="İl"
        >
          {PROVINCES_SORTED.map((p) => (
            <option key={p.plate} value={p.plate}>
              {String(p.plate).padStart(2, '0')} · {p.name}
            </option>
          ))}
        </select>
        <select
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="h-9 min-w-0 flex-1 rounded-lg border border-slate-600 bg-slate-900 px-2 text-sm outline-none focus:border-amber-500"
          aria-label="İlçe"
        >
          {[...list].sort(byName).map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </div>
      <div className={`scroll-thin grid grid-cols-2 gap-1 overflow-y-auto pr-1 ${compact ? 'max-h-56' : 'max-h-40'}`}>
        {list.map((d) => {
          const free = freePlots(d.id);
          const sel = d.id === value;
          return (
            <button
              key={d.id}
              type="button"
              onClick={() => onChange(d.id)}
              className={`rounded-md px-2 py-1 text-left text-xs transition ${sel ? 'bg-amber-500 text-slate-950' : 'bg-slate-900/70 hover:bg-slate-700'}`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="truncate font-semibold">{ownedDistricts.has(d.id) ? '⛽ ' : ''}{d.name}</span>
                {d.coast && <span title="Deniz kıyısı">🌊</span>}
              </div>
              <div className={`text-[10px] ${sel ? 'text-slate-800' : 'text-slate-400'}`}>
                {num(d.pop)} kişi · <span className={sel ? '' : free ? 'text-emerald-300' : 'text-rose-300'}>{free ? `${free} boş arsa` : 'boş arsa yok'}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DistrictInfo({ district }: { district: number }) {
  const p = districtProfile(district);
  const start = startPlot(district);
  const region = regionOf(slotId(district, start.index));
  const chain = CHAINS.find((c) => c.id === start.from);
  const occupied = 20 - freePlots(district);
  const level = p.urban > 0.7 ? 'Zor: yoğun rekabet' : p.district.pop < 20_000 ? 'Kolay: az rakip, az müşteri' : 'Orta';
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900/60 p-3 text-xs">
      <div className="flex items-center justify-between">
        <div className="text-sm font-bold text-amber-300">{districtLabel(district)}</div>
        <div className="text-slate-400">{p.province.region}</div>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
        <div className="rounded-md bg-slate-800 p-1.5">Nüfus<br /><b>{num(p.district.pop)}</b></div>
        <div className="rounded-md bg-slate-800 p-1.5">Rakip istasyon<br /><b className={occupied >= 15 ? 'text-rose-300' : ''}>{occupied} / 20</b></div>
        <div className="rounded-md bg-slate-800 p-1.5">Trafik<br /><b>%{Math.round(p.traffic * 100)}</b></div>
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        {p.coastal && <span className="rounded-full bg-sky-900/60 px-2 py-0.5 text-sky-200">🌊 Deniz kıyısı</span>}
        {p.lake && <span className="rounded-full bg-blue-900/60 px-2 py-0.5 text-blue-200">🛶 Göl</span>}
        {p.mountains > 0.9 && <span className="rounded-full bg-stone-700/70 px-2 py-0.5 text-stone-200">⛰️ Dağlık</span>}
        {p.aridity > 0.5 && <span className="rounded-full bg-yellow-900/50 px-2 py-0.5 text-yellow-200">🌾 Bozkır</span>}
        {p.forest > 0.6 && <span className="rounded-full bg-emerald-900/60 px-2 py-0.5 text-emerald-200">🌲 Ormanlık</span>}
        <span className="rounded-full bg-slate-700 px-2 py-0.5 text-slate-200">{level}</span>
      </div>
      <div className="mt-2 rounded-md bg-slate-800 p-2 text-slate-200">
        {chain ? (
          <>🔑 İlçede boş arsa kalmadı — yine de başlıyorsun: {chain.independent ? 'bir bağımsız işletmeci' : <b style={{ color: chain.color }}>{chain.name}</b>} <b>{region.name}</b> istasyonunu sana devredecek.</>
        ) : (
          <>⛽ Başlangıç istasyonun: <b>{region.icon} {region.name}</b> (boş arsa, ücretsiz).</>
        )}
      </div>
    </div>
  );
}

/** Full-screen start screen (first launch, or "new game"). */
export function NewGameScreen() {
  const setupDone = useGame((s) => s.company.setupDone);
  const open = useGame((s) => s.ui.setup);
  const start = useGame((s) => s.startGame);
  const close = useGame((s) => s.closeSetup);
  const currentName = useGame((s) => s.company.companyName);
  const home = useGame((s) => s.company.homeDistrict);
  const [district, setDistrict] = useState(home);
  const [name, setName] = useState(setupDone ? currentName : '');
  if (setupDone && !open) return null;
  return (
    <div className="pointer-events-auto absolute inset-0 z-[90] overflow-y-auto bg-slate-950/85 p-3 backdrop-blur-sm">
      <div className="glass mx-auto my-2 w-full max-w-2xl rounded-2xl border border-amber-500/40 p-4 shadow-2xl sm:my-6">
        <div className="flex items-center gap-3">
          <div className="text-4xl">⛽</div>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-extrabold text-amber-300">Petrol Station Tycoon</h1>
            <p className="text-xs text-slate-300">Türkiye'nin 81 ilinde, 973 ilçesinde akaryakıt zincirini kur. Her ilçede 20 istasyon arsası var — rakip zincirlerle yarış!</p>
          </div>
          {setupDone && (
            <button type="button" onClick={close} className="rounded-lg px-2.5 py-1 text-lg text-slate-300 hover:bg-slate-700" aria-label="Kapat">
              ✕
            </button>
          )}
        </div>
        <label className="mt-4 block text-xs font-semibold text-slate-300">
          Şirketinin adı
          <input
            value={name}
            maxLength={32}
            placeholder="Yolüstü Petrol"
            onChange={(e) => setName(e.target.value)}
            className="mt-1 h-10 w-full rounded-lg border border-slate-600 bg-slate-900 px-3 text-sm outline-none focus:border-amber-500"
          />
        </label>
        <div className="mt-3 text-xs font-semibold text-slate-300">Nereden başlamak istersin? Haritadan bir il, sonra ilçe seç.</div>
        <div className="mt-1">
          <DistrictPicker value={district} onChange={setDistrict} />
        </div>
        <div className="mt-3">
          <DistrictInfo district={district} />
        </div>
        {setupDone && <div className="mt-2 text-[11px] text-rose-300">Dikkat: yeni oyun mevcut ilerlemenin yerine geçer.</div>}
        <Button className="mt-3 w-full py-3 text-base" onClick={() => start(name || 'Yolüstü Petrol', district)}>
          🚀 {districtLabel(district)} ilçesinde başla
        </Button>
        <div className="mt-2 text-center text-[10px] text-slate-500">Harita ve il/ilçe verisi: turkiye-api (MIT), Turkey-Maps-GeoJSON (Apache-2.0)</div>
      </div>
    </div>
  );
}

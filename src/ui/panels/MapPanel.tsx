// Map menu: the current district's 20 plots, a map of Turkey to pick any province / district,
// and the list of the player's stations.

import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useGame } from '../../game/store';
import { districtRegions, regionOf, type RegionConfig } from '../../game/config/regions';
import { regionAvailability } from '../../game/systems/stations';
import { buyoutAvailability } from '../../game/systems/rivals';
import { STRATEGY, ownersOf, rivalOf } from '../../game/config/rivals';
import { pumpCount, tankCapacity, levelOf } from '../../game/derived';
import { FUEL_TYPES } from '../../game/types';
import { districtLabel, districtOfSlot, districtProfile } from '../../game/world/turkey';
import { Button, Card, Tabs, num, tl } from '../kit';
import { Icon } from '../icons';
import { DistrictGrid } from '../TurkeyMap';
import { DistrictPicker } from '../NewGame';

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
      right={<span className="text-[11px] text-slate-400">{districtLabel(region.district)} · {region.short}</span>}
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
  return (
    <Card
      title={<span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: rival.color }} />{region.icon} {region.name}</span>}
      right={<span className="text-sm font-bold text-rose-300">{av.price != null ? tl(av.price) : ''}</span>}
    >
      <div className="text-xs text-slate-300">
        {rival.independent ? (
          <>Bu arsada <b>bağımsız bir işletmecinin</b> istasyonu çalışıyor. Komşu istasyonlarla müşteriyi paylaşıyor.</>
        ) : (
          <>Bu arsada <b style={{ color: rival.color }}>{rival.name}</b> istasyonu çalışıyor ({st.label} strateji). Aynı yol üzerindeki komşu istasyonların müşterilerini paylaşıyor.</>
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        {region.traits.map((t) => (
          <span key={t} className="rounded-full bg-slate-900/70 px-2 py-0.5 text-[10px] text-sky-300">{t}</span>
        ))}
      </div>
      <div className="mt-2 text-[11px] text-slate-400">
        Satın alma teklifi: arsa değerinin {rival.independent ? '~1,3 katı (bağımsız işletmeci)' : '~1,5 katı'}. İstasyon çalışır halde, tanklar dolu ve müşteri itibarıyla birlikte devralınır.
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

type Tab = 'ilce' | 'turkiye' | 'istasyonlar';

export function MapPanel() {
  const activeRegion = useGame((s) => s.game.regionId);
  const stations = useGame(useShallow((s) => s.company.stations.map((x) => x.regionId)));
  const [tab, setTab] = useState<Tab>('ilce');
  const [district, setDistrict] = useState(() => districtOfSlot(activeRegion));
  const [sel, setSel] = useState<string>(activeRegion);
  const regions = useMemo(() => districtRegions(district), [district]);
  const owners = useGame(useShallow((s) => ownersOf(s.company, district)));
  const mine = useMemo(() => new Set(stations), [stations]);
  const region = sel && districtOfSlot(sel) === district ? regionOf(sel) : regions[0];
  const rivalHere = useGame((s) => !!rivalOf(s.company, region.id));
  const p = districtProfile(district);
  const free = regions.filter((r) => !owners[r.index] && !mine.has(r.id)).length;
  const here = regions.filter((r) => mine.has(r.id)).length;
  const isActiveDistrict = districtOfSlot(activeRegion) === district;
  const total = useGame(useShallow((s) => ({
    rev: s.company.stations.reduce((a, x) => a + x.dayRevenue, 0),
    cust: s.company.stations.reduce((a, x) => a + x.dayCustomers, 0),
  })));
  const goDistrict = (d: number) => {
    setDistrict(d);
    setSel('');
    setTab('ilce');
  };
  return (
    <div className="space-y-3">
      <Tabs<Tab>
        tabs={[
          { id: 'ilce', label: 'İlçe' },
          { id: 'turkiye', label: 'Türkiye' },
          { id: 'istasyonlar', label: `İstasyonlarım (${stations.length})` },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'ilce' && (
        <>
          <Card
            title={<span className="flex items-center gap-2"><Icon name="map" className="h-4 w-4" /> {districtLabel(district)}</span>}
            right={<span className="text-[11px] text-slate-400">{p.province.region}</span>}
          >
            <div className="mb-2 grid grid-cols-3 gap-1.5 text-center text-[11px]">
              <div className="rounded-md bg-slate-900/60 p-1.5">Nüfus<br /><b className="tabular-nums">{num(p.district.pop)}</b></div>
              <div className="rounded-md bg-slate-900/60 p-1.5">Boş arsa<br /><b className={free ? 'text-emerald-300' : 'text-rose-300'}>{free} / 20</b></div>
              <div className="rounded-md bg-slate-900/60 p-1.5">Senin<br /><b className="text-amber-300">{here}</b></div>
            </div>
            <DistrictGrid district={district} regions={regions} owners={owners} mine={mine} selected={region.id} onSelect={setSel} />
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-400">
              <span><span className="mr-1 inline-block h-2 w-2 rounded-sm bg-amber-400" />Senin</span>
              <span><span className="mr-1 inline-block h-2 w-2 rounded-sm border border-dashed border-slate-300" />Satılık</span>
              <span>Renkli: rakip zincir</span>
              {!isActiveDistrict && (
                <button type="button" className="ml-auto text-sky-300 underline" onClick={() => goDistrict(districtOfSlot(activeRegion))}>
                  Aktif ilçeye dön
                </button>
              )}
            </div>
            {!isActiveDistrict && <div className="mt-2 rounded-md bg-sky-900/40 px-2 py-1 text-[11px] text-sky-200">Bu ilçede bir istasyon kurduğunda 3D sahne bu ilçeye geçer.</div>}
          </Card>
          {mine.has(region.id) ? <OwnedCard region={region} /> : rivalHere ? <BuyoutCard region={region} /> : <BuyCard region={region} />}
        </>
      )}
      {tab === 'turkiye' && (
        <Card title="🇹🇷 Türkiye" right={<span className="text-[11px] text-slate-400">81 il · 973 ilçe</span>}>
          <DistrictPicker value={district} onChange={goDistrict} owned={stations} compact />
        </Card>
      )}
      {tab === 'istasyonlar' && (
        <>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-md bg-slate-900/60 p-2">Zincir cirosu (bugün): <b className="tabular-nums text-sky-300">{tl(total.rev)}</b></div>
            <div className="rounded-md bg-slate-900/60 p-2">Toplam müşteri: <b className="tabular-nums">{num(total.cust)}</b></div>
          </div>
          {stations.map((g) => (
            <OwnedCard key={g} region={regionOf(g)} />
          ))}
        </>
      )}
    </div>
  );
}

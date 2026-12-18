import { useGame } from '../../game/store';
import {
  attendantCoverage,
  customersPerHour,
  fuelEnabled,
  has,
  marketLevelInfo,
  priceFactor,
  pumpCount,
  pumpFlow,
  tankCapacity,
  washOpen,
} from '../../game/derived';
import { FUELS } from '../../game/config/balance';
import { FUEL_TYPES } from '../../game/types';
import { getWorld } from '../../game/world/world';
import { Bar, Card, NumberField, Stat, num, tl } from '../kit';
import { useEffect, useState } from 'react';

function usePumpSnapshot(stationId: string) {
  const read = () => {
    const w = getWorld(stationId);
    return { snap: w ? w.pumps.map((p) => ({ ...p })) : [], queue: w?.queue.length ?? 0 };
  };
  const [state, setState] = useState(read);
  useEffect(() => {
    setState(read());
    const id = setInterval(() => setState(read()), 400);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stationId]);
  return state;
}

export function StationPanel() {
  const g = useGame((s) => s.game);
  const setFuelPrice = useGame((s) => s.setFuelPrice);
  const setServicePrice = useGame((s) => s.setServicePrice);
  const { snap, queue } = usePumpSnapshot(g.stationId);
  const n = pumpCount(g);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Pompa" value={n} sub={`${pumpFlow(g)} L/dk`} />
        <Stat label="Kuyruk" value={`${queue} / 4`} tone={queue >= 4 ? 'text-rose-400' : 'text-slate-100'} />
        <Stat label="Beklenen müşteri" value={`${customersPerHour(g).toFixed(1)}/sa`} />
        <Stat label="Temizlik" value={`%${Math.round(g.cleanliness)}`} tone={g.cleanliness > 60 ? 'text-emerald-400' : 'text-amber-300'} />
      </div>

      <Card title="Akaryakıt fiyatları" right={<span className="text-[11px] text-slate-400">Rakip fiyatı talebi belirler</span>}>
        <div className="space-y-3">
          {FUEL_TYPES.map((f) => {
            const fs = g.fuels[f];
            const enabled = fuelEnabled(g, f);
            const margin = fs.sellPrice - fs.wholesale;
            const pf = priceFactor(fs.sellPrice, fs.competitor);
            const cap = tankCapacity(g, f);
            return (
              <div key={f} className={`rounded-lg bg-slate-900/50 p-2.5 ${enabled ? '' : 'opacity-50'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full" style={{ background: FUELS[f].color }} />
                    <span className="font-semibold">{FUELS[f].name}</span>
                    {!enabled && <span className="rounded bg-slate-700 px-1.5 text-[10px]">LPG ünitesi gerekli</span>}
                  </div>
                  {enabled && <NumberField value={fs.sellPrice} step={0.1} digits={2} suffix="₺/L" onCommit={(v) => setFuelPrice(f, v)} />}
                </div>
                {enabled && (
                  <>
                    <div className="mt-2 grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px] text-slate-400 sm:grid-cols-3">
                      <div>
                        Alış: <span className="text-slate-200">{fs.wholesale.toFixed(2)} ₺</span>
                      </div>
                      <div>
                        Rakip: <span className="text-slate-200">{fs.competitor.toFixed(2)} ₺</span>
                      </div>
                      <div>
                        Marj:{' '}
                        <span className={margin > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                          {margin.toFixed(2)} ₺ (%{((margin / fs.sellPrice) * 100).toFixed(1)})
                        </span>
                      </div>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2 text-[11px]">
                      <span className="w-24 text-slate-400">Fiyat cazibesi</span>
                      <Bar value={pf / 1.6} color={pf >= 1 ? 'bg-emerald-500' : pf > 0.6 ? 'bg-amber-500' : 'bg-rose-500'} />
                      <span className="w-12 text-right tabular-nums">×{pf.toFixed(2)}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-[11px]">
                      <span className="w-24 text-slate-400">Tank</span>
                      <Bar value={fs.stock / cap} color={fs.stock / cap < 0.15 ? 'bg-rose-500' : 'bg-sky-500'} />
                      <span className="w-28 text-right tabular-nums">
                        {num(fs.stock)} / {num(cap)} L
                      </span>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      <Card title="Pompalar">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {snap.slice(0, n).map((p, i) => {
            const v = getWorld(g.stationId)?.byId(p.vehicle);
            return (
              <div key={i} className="rounded-lg bg-slate-900/50 p-2 text-xs">
                <div className="flex justify-between">
                  <span className="font-semibold">Pompa {i + 1}</span>
                  <span className={p.busy ? 'text-amber-300' : p.vehicle !== null ? 'text-sky-300' : 'text-emerald-400'}>
                    {p.busy ? 'Dolum' : p.vehicle !== null ? 'Araç geliyor' : 'Boş'}
                  </span>
                </div>
                <div className="mt-1 text-slate-400">{v && p.busy ? `${FUELS[v.fuel].name} · ${num(v.liters)} L` : '—'}</div>
                <Bar value={p.progress} color="bg-amber-500" className="mt-1" />
              </div>
            );
          })}
        </div>
        <div className="mt-2 text-[11px] text-slate-400">
          Pompa görevlisi kapsaması: %{Math.round(attendantCoverage(g) * 100)} — görevliler dolumu hızlandırır ve memnuniyeti artırır.
        </div>
      </Card>

      {(has(g, 'car_wash') || has(g, 'service')) && (
        <Card title="Hizmet fiyatları">
          <div className="space-y-2">
            {has(g, 'car_wash') && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold">Oto yıkama</div>
                  <div className={`text-[11px] ${washOpen(g) ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {washOpen(g) ? 'Açık' : 'Kapalı — yıkama personeli işe al'}
                  </div>
                </div>
                <NumberField value={g.washPrice} step={10} suffix="₺" onCommit={(v) => setServicePrice('wash', v)} />
              </div>
            )}
            {has(g, 'service') && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-semibold">Lastik & bakım</div>
                <NumberField value={g.servicePrice} step={25} suffix="₺" onCommit={(v) => setServicePrice('service', v)} />
              </div>
            )}
          </div>
        </Card>
      )}
      <div className="text-center text-[11px] text-slate-500">
        {marketLevelInfo(g).name} · İtibar %{Math.round(g.reputation)} · Bugün kaybedilen müşteri: {g.today.lostCustomers} · Kasa {tl(g.money)}
      </div>
    </div>
  );
}

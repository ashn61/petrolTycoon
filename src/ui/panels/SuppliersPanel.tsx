import { useState } from 'react';
import { useGame } from '../../game/store';
import { formatClock, fuelEnabled, dayOf, pendingLiters, tankCapacity } from '../../game/derived';
import { FUELS } from '../../game/config/balance';
import { SUPPLIERS } from '../../game/config/content';
import { maxOrderable, supplierPrice } from '../../game/systems/economy';
import { FUEL_TYPES, type FuelType } from '../../game/types';
import { Bar, Button, Card, num, tl } from '../kit';

export function SuppliersPanel() {
  const g = useGame((s) => s.game);
  const order = useGame((s) => s.orderFuel);
  const [fuel, setFuel] = useState<FuelType>('benzin');
  const [supplier, setSupplier] = useState('marmara');
  const max = maxOrderable(g, fuel);
  const [liters, setLiters] = useState(3000);
  const sup = SUPPLIERS.find((s) => s.id === supplier)!;
  const price = supplierPrice(g, fuel, supplier);
  const amount = Math.min(liters, max);
  const cost = Math.round(amount * price);
  const enabled = fuelEnabled(g, fuel);
  const valid = enabled && amount >= sup.minLiters && cost <= g.money;
  return (
    <div className="space-y-3">
      <Card title="Tank durumu">
        <div className="space-y-2">
          {FUEL_TYPES.filter((f) => fuelEnabled(g, f)).map((f) => {
            const cap = tankCapacity(g, f);
            const st = g.fuels[f].stock;
            const pend = pendingLiters(g, f);
            return (
              <div key={f} className="text-xs">
                <div className="mb-0.5 flex justify-between">
                  <span className="font-semibold" style={{ color: FUELS[f].color }}>{FUELS[f].name}</span>
                  <span className="tabular-nums text-slate-300">
                    {num(st)} L {pend > 0 && <span className="text-sky-300">(+{num(pend)} yolda)</span>} / {num(cap)} L
                  </span>
                </div>
                <Bar value={st / cap} color={st / cap < 0.15 ? 'bg-rose-500' : 'bg-sky-500'} />
              </div>
            );
          })}
        </div>
      </Card>

      <Card title="Yeni yakıt siparişi">
        <div className="mb-2 flex gap-1">
          {FUEL_TYPES.map((f) => (
            <button
              key={f}
              type="button"
              disabled={!fuelEnabled(g, f)}
              onClick={() => setFuel(f)}
              className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-semibold disabled:opacity-30 ${fuel === f ? 'bg-amber-500 text-slate-950' : 'bg-slate-700 hover:bg-slate-600'}`}
            >
              {FUELS[f].name}
            </button>
          ))}
        </div>
        <div className="space-y-1.5">
          {SUPPLIERS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSupplier(s.id)}
              className={`w-full rounded-lg border p-2 text-left text-xs transition ${supplier === s.id ? 'border-amber-500 bg-amber-500/10' : 'border-slate-700 bg-slate-900/40 hover:border-slate-500'}`}
            >
              <div className="flex justify-between">
                <span className="font-semibold">{s.name}</span>
                <span className="tabular-nums text-amber-300">{supplierPrice(g, fuel, s.id).toFixed(2)} ₺/L</span>
              </div>
              <div className="mt-0.5 flex justify-between text-slate-400">
                <span>{s.description}</span>
                <span className="shrink-0 pl-2">
                  ⏱ {s.deliveryHours} sa · min {num(s.minLiters)} L
                </span>
              </div>
            </button>
          ))}
        </div>
        <div className="mt-3">
          <div className="mb-1 flex justify-between text-xs">
            <span>Miktar</span>
            <span className="tabular-nums font-semibold">{num(amount)} L</span>
          </div>
          <input
            type="range"
            className="w-full"
            min={0}
            max={Math.max(500, max)}
            step={100}
            value={Math.min(liters, Math.max(500, max))}
            onChange={(e) => setLiters(+e.target.value)}
          />
          <div className="mt-1 flex flex-wrap gap-1">
            {[1000, 3000, 5000].map((v) => (
              <Button key={v} small variant="secondary" onClick={() => setLiters(v)}>{num(v)} L</Button>
            ))}
            <Button small variant="secondary" onClick={() => setLiters(Math.floor(max / 100) * 100)}>Tankı doldur</Button>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2 rounded-lg bg-slate-900/60 p-2">
          <div className="text-xs">
            <div className="text-slate-400">Toplam tutar</div>
            <div className="text-base font-bold tabular-nums">{tl(cost)}</div>
            {!enabled && <div className="text-rose-400">Bu yakıt için ünite yok</div>}
            {enabled && amount < sup.minLiters && <div className="text-rose-400">Min. {num(sup.minLiters)} L (boş tank: {num(max)} L)</div>}
            {cost > g.money && <div className="text-rose-400">Bakiye yetersiz</div>}
          </div>
          <Button disabled={!valid} onClick={() => order(fuel, amount, supplier)}>Sipariş ver</Button>
        </div>
      </Card>

      <Card title={`Yoldaki siparişler (${g.orders.length})`}>
        {!g.orders.length && <div className="text-xs text-slate-500">Bekleyen sipariş yok.</div>}
        <div className="space-y-1.5">
          {g.orders.map((o) => (
            <div key={o.id} className="flex justify-between rounded-lg bg-slate-900/50 p-2 text-xs">
              <span>
                <b style={{ color: FUELS[o.fuel].color }}>{FUELS[o.fuel].name}</b> · {num(o.liters)} L · {SUPPLIERS.find((s) => s.id === o.supplierId)?.name}
              </span>
              <span className="text-slate-300">{o.dispatched ? '🚚 Boşaltılıyor' : `Gün ${dayOf(o.arrivalTime)} ${formatClock(o.arrivalTime)}`}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

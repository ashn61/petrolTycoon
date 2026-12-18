import { useGame } from '../../game/store';
import { marketCapacity, marketItemEnabled, marketLevelInfo, rolePower } from '../../game/derived';
import { MARKET_ITEMS, MARKET_ITEM_IDS, MARKET_RESTOCK_FEE } from '../../game/config/balance';
import { restockCost } from '../../game/systems/economy';
import { Bar, Button, Card, NumberField, Stat, num, tl } from '../kit';

export function MarketPanel() {
  const g = useGame((s) => s.game);
  const setPrice = useGame((s) => s.setMarketPrice);
  const restock = useGame((s) => s.restockMarket);
  const openPanel = useGame((s) => s.openPanel);
  const info = marketLevelInfo(g);
  const enabled = MARKET_ITEM_IDS.filter((id) => marketItemEnabled(g, id));
  const totalRestock = enabled.reduce((a, id) => a + restockCost(g, id).cost, 0);
  const cashier = rolePower(g, 'kasiyer') > 0;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Market" value={info.name} sub={`Seviye ${info.level}`} />
        <Stat label="Bugün satış" value={tl(g.today.income.market)} tone="text-violet-300" />
        <Stat label="Satılan ürün" value={num(g.today.marketSales)} />
        <Stat label="Kasiyer" value={cashier ? 'Var' : 'Yok'} tone={cashier ? 'text-emerald-400' : 'text-rose-400'} sub={cashier ? undefined : 'Satışlar %45 düşük'} />
      </div>
      <Card
        title="Ürünler ve stok"
        right={
          <Button small onClick={() => restock(enabled)} disabled={totalRestock <= 0 || g.money < totalRestock + MARKET_RESTOCK_FEE}>
            Tümünü doldur ({tl(totalRestock + (totalRestock > 0 ? MARKET_RESTOCK_FEE : 0))})
          </Button>
        }
      >
        <div className="space-y-2">
          {MARKET_ITEM_IDS.map((id) => {
            const c = MARKET_ITEMS[id];
            const item = g.market[id];
            const on = marketItemEnabled(g, id);
            const cap = marketCapacity(g, id);
            const rc = restockCost(g, id);
            return (
              <div key={id} className={`rounded-lg bg-slate-900/50 p-2.5 ${on ? '' : 'opacity-50'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold">{c.name}</div>
                    <div className="text-[11px] text-slate-400">
                      Maliyet {tl(c.unitCost)} · Marj {on ? `%${Math.round(((item.sellPrice - c.unitCost) / item.sellPrice) * 100)}` : '—'}
                    </div>
                  </div>
                  {on ? (
                    <NumberField value={item.sellPrice} step={1} suffix="₺" onCommit={(v) => setPrice(id, v)} />
                  ) : (
                    <button type="button" className="rounded bg-slate-700 px-2 py-1 text-[11px]" onClick={() => openPanel('gelistirme')}>
                      Market Sv.{c.minLevel} gerekli
                    </button>
                  )}
                </div>
                {on && (
                  <div className="mt-2 flex items-center gap-2 text-[11px]">
                    <Bar value={item.stock / cap} color={item.stock / cap < 0.2 ? 'bg-rose-500' : 'bg-violet-500'} />
                    <span className="w-20 text-right tabular-nums">
                      {num(item.stock)}/{num(cap)}
                    </span>
                    <Button small variant="secondary" onClick={() => restock([id])} disabled={rc.units <= 0 || g.money < rc.cost + MARKET_RESTOCK_FEE}>
                      Doldur {rc.units > 0 ? tl(rc.cost + MARKET_RESTOCK_FEE) : ''}
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="mt-2 text-[11px] text-slate-400">Her sipariş için {tl(MARKET_RESTOCK_FEE)} teslimat ücreti alınır. Yüksek fiyat satışları düşürür; temizlik ve kasiyer satışları artırır.</div>
      </Card>
    </div>
  );
}

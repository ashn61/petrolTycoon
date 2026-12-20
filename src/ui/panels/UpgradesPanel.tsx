import { useState } from 'react';
import { isSeaside, regionOf } from '../../game/config/regions';
import { useGame } from '../../game/store';
import { has, levelOf, upgradeAvailability } from '../../game/derived';
import { UPGRADES, type UpgradeCategory } from '../../game/config/content';
import { Button, Tabs, tl } from '../kit';

const CATS: { id: UpgradeCategory | 'hepsi'; label: string }[] = [
  { id: 'hepsi', label: 'Tümü' },
  { id: 'pompa', label: 'Pompalar' },
  { id: 'market', label: 'Market' },
  { id: 'hizmet', label: 'Hizmetler' },
  { id: 'konfor', label: 'Konfor' },
  { id: 'altyapi', label: 'Altyapı' },
  { id: 'pazarlama', label: 'Pazarlama' },
  { id: 'arazi', label: 'Arazi' },
];

export function UpgradesPanel() {
  const g = useGame((s) => s.game);
  const buy = useGame((s) => s.buyUpgrade);
  const [cat, setCat] = useState<UpgradeCategory | 'hepsi'>('hepsi');
  const [confirm, setConfirm] = useState<string | null>(null);
  const level = levelOf(g.xp);
  const list = UPGRADES.filter((u) => (!u.seaside || isSeaside(regionOf(g.regionId))) && (cat === 'hepsi' || u.category === cat)).sort((a, b) => {
    const oa = has(g, a.id) ? 2 : 0;
    const ob = has(g, b.id) ? 2 : 0;
    return oa - ob || a.level - b.level || a.cost - b.cost;
  });
  return (
    <div>
      <Tabs tabs={CATS} value={cat} onChange={setCat} />
      <div className="mb-2 text-[11px] text-slate-400">
        İstasyon seviyen: <b className="text-amber-400">{level}</b> · Kurulu: <b className="text-emerald-400">{UPGRADES.filter((u) => has(g, u.id)).length}</b> / {UPGRADES.length}. Müşterilere hizmet ettikçe ve yatırım yaptıkça seviye atlarsın.
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {list.map((u) => {
          const owned = has(g, u.id);
          const av = upgradeAvailability(g, u.id);
          return (
            <div key={u.id} className={`flex flex-col rounded-xl border p-3 ${owned ? 'border-emerald-600/50 bg-emerald-900/20' : 'border-slate-700/60 bg-slate-800/60'}`}>
              <div className="flex items-start gap-2">
                <span className="text-2xl">{u.icon}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold">{u.name}</div>
                  <div className="text-[11px] text-slate-400">{u.description}</div>
                </div>
              </div>
              <div className="mt-2 rounded-md bg-slate-900/60 px-2 py-1 text-[11px] text-sky-300">{u.effect}</div>
              <div className="mt-2 flex items-center justify-between gap-2">
                <div className="text-sm font-bold tabular-nums text-amber-300">{owned ? '✓ Kuruldu' : tl(u.cost)}</div>
                {!owned &&
                  (confirm === u.id ? (
                    <div className="flex gap-1">
                      <Button small variant="success" onClick={() => { buy(u.id); setConfirm(null); }}>Onayla</Button>
                      <Button small variant="ghost" onClick={() => setConfirm(null)}>İptal</Button>
                    </div>
                  ) : (
                    <Button small disabled={!av.ok} onClick={() => setConfirm(u.id)} title={av.reason}>
                      {av.ok ? 'Satın al' : av.reason}
                    </Button>
                  ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

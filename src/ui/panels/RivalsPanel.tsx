// Competition: league table of the player's chain against the AI chains, their land and news.

import { useShallow } from 'zustand/react/shallow';
import { useGame } from '../../game/store';
import { regionOf } from '../../game/config/regions';
import { districtLabel } from '../../game/world/turkey';
import { STRATEGY, rivalPlots } from '../../game/config/rivals';
import { standings } from '../../game/systems/rivals';
import { Bar, Button, Card, tl } from '../kit';
import { Icon } from '../icons';

const MEDAL = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];

export function RivalsPanel() {
  const company = useGame((s) => s.company);
  const open = useGame((s) => s.openPanel);
  const rows = standings(company);
  const rivals = useGame(useShallow((s) => s.company.rivals));
  const newsList = useGame((s) => s.company.rivalNews);
  const time = company.time;
  const plots = rivalPlots(company);
  const topValue = Math.max(...rows.map((r) => r.value), 1);
  return (
    <div className="space-y-3">
      <Card title={<span className="flex items-center gap-2"><Icon name="podium" className="h-4 w-4" /> Sıralama</span>} right={<span className="text-[11px] text-slate-400">Şirket değerine göre</span>}>
        <div className="space-y-2">
          {rows.map((r, i) => (
            <div key={r.id} className={`rounded-lg p-2 ${r.player ? 'bg-amber-500/15 ring-1 ring-amber-500/50' : 'bg-slate-900/60'}`}>
              <div className="flex items-center gap-2">
                <span className="w-6 text-center text-base">{MEDAL[i] ?? i + 1}</span>
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: r.color }} />
                <span className={`min-w-0 flex-1 truncate text-sm font-bold ${r.player ? 'text-amber-300' : ''}`}>{r.name}{r.player ? ' (sen)' : ''}</span>
                <span className="text-sm font-bold tabular-nums">{tl(r.value)}</span>
              </div>
              <Bar value={r.value / topValue} color={r.player ? 'bg-amber-500' : 'bg-slate-400'} className="mt-1.5" />
              <div className="mt-1 flex justify-between text-[11px] text-slate-400">
                <span>{r.stations} istasyon</span>
                <span>Dünkü ciro {tl(r.dayRevenue)}</span>
                <span className="font-semibold text-sky-300">Pazar payı %{Math.round(r.share * 100)}</span>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-2 text-[11px] text-slate-400">Şirket değeri = kasa − kredi + istasyonlar ve yatırımlar. Pazar payı dünkü cirolara göre hesaplanır, her gün sonunda güncellenir.</div>
      </Card>

      {rivals.filter((r) => !r.independent && plots.some(([, x]) => x.id === r.id)).map((r) => {
        const st = STRATEGY[r.strategy];
        const campaign = r.campaign && r.campaign.until > time ? r.campaign : null;
        return (
          <Card key={r.id} title={<span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: r.color }} />{r.name}</span>} right={<span className="rounded-full bg-slate-900/70 px-2 py-0.5 text-[10px] text-slate-300">{st.label}</span>}>
            <div className="text-xs text-slate-300">{st.desc}</div>
            <div className="mt-2 flex flex-wrap gap-1">
              {plots.filter(([, x]) => x.id === r.id).map(([g]) => (
                <span key={g} className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: `${r.color}33`, color: '#e2e8f0' }} title={districtLabel(regionOf(g).district)}>
                  {regionOf(g).icon} {regionOf(g).short}
                </span>
              ))}
            </div>
            {campaign && <div className="mt-2 rounded-md bg-rose-900/40 px-2 py-1 text-[11px] text-rose-200">📣 {regionOf(campaign.region).short} istasyonunda indirim kampanyası sürüyor</div>}
            <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-md bg-slate-900/60 p-1.5">Fiyat: <b>{r.strategy === 'ucuz' ? 'Düşük' : r.strategy === 'premium' ? 'Yüksek' : 'Orta'}</b></div>
              <div className="rounded-md bg-slate-900/60 p-1.5">İtibar: <b>%{Math.round(r.reputation)}</b></div>
            </div>
          </Card>
        );
      })}

      <Card title="📰 Piyasa haberleri">
        {newsList.length === 0 ? (
          <div className="text-xs text-slate-400">Henüz bir hareket yok. Rakipler 3. günden itibaren senin ilçelerindeki boş arsaları almaya başlar — önce sen kap!</div>
        ) : (
          <ul className="space-y-1.5">
            {[...newsList].reverse().slice(0, 12).map((n, i) => (
              <li key={i} className="flex gap-2 text-xs">
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full" style={{ background: n.color }} />
                <span className="text-slate-400">G{n.day}</span>
                <span className="text-slate-200">{n.text}</span>
              </li>
            ))}
          </ul>
        )}
        <Button small variant="secondary" className="mt-2" onClick={() => open('harita')}>Haritada gör</Button>
      </Card>

      <Card title="💡 Nasıl öne geçerim?">
        <ul className="list-disc space-y-1 pl-4 text-xs text-slate-300">
          <li>Her ilçede 20 arsa var; boş arsaları rakiplerden önce al. Başka illerde de istasyon açabilirsin.</li>
          <li>Aynı yol üzerindeki komşu rakip müşterini böler; fiyatını rakibin biraz altında tut.</li>
          <li>Rakip istasyonları Harita menüsünden satın alarak ilçede büyüyebilirsin; bağımsız istasyonlar daha ucuzdur.</li>
          <li>Kampanya haberlerinde fiyatlarını geçici olarak düşür, müşteri kaçırma.</li>
        </ul>
      </Card>
    </div>
  );
}

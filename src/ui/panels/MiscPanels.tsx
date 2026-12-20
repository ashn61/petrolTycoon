import { useState } from 'react';
import { useGame } from '../../game/store';
import { QUESTS } from '../../game/config/content';
import { FUELS } from '../../game/config/balance';
import { levelOf, sumRecord, xpForLevel } from '../../game/derived';
import { exportSave } from '../../game/save';
import { FUEL_TYPES } from '../../game/types';
import { Bar, Button, Card, MiniBars, Stat, Tabs, num, tl } from '../kit';

export function QuestsPanel() {
  const g = useGame((s) => s.game);
  const level = levelOf(g.xp);
  return (
    <div className="space-y-3">
      <Card title={`İstasyon seviyesi ${level}`}>
        <Bar value={(g.xp - xpForLevel(level)) / (xpForLevel(level + 1) - xpForLevel(level))} color="bg-amber-500" />
        <div className="mt-1 text-[11px] text-slate-400">
          {num(g.xp)} / {num(xpForLevel(level + 1))} XP — müşteri, hizmet, yatırım ve görevler XP kazandırır.
        </div>
      </Card>
      <div className="space-y-2">
        {QUESTS.map((q, i) => {
          const done = g.quests.completed.includes(q.id);
          const active = i === g.quests.index;
          const locked = i > g.quests.index;
          return (
            <div
              key={q.id}
              className={`rounded-xl border p-3 ${done ? 'border-emerald-700/50 bg-emerald-900/20' : active ? 'border-amber-500 bg-amber-500/10' : 'border-slate-700/60 bg-slate-800/40'} ${locked ? 'opacity-50' : ''}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold">
                    {done ? '✅' : active ? '🎯' : '🔒'} {q.title}
                  </div>
                  <div className="text-[11px] text-slate-400">{q.description}</div>
                </div>
                <div className="shrink-0 text-right text-xs">
                  <div className="font-bold text-emerald-400">+{num(q.reward)} ₺</div>
                  <div className="text-amber-300">+{q.xp} XP</div>
                </div>
              </div>
              {active && (
                <>
                  <Bar value={q.progress(g)} color="bg-amber-500" className="mt-2" />
                  <div className="mt-1 text-[11px] text-slate-400">{q.progressLabel(g)}</div>
                </>
              )}
            </div>
          );
        })}
        {g.quests.index >= QUESTS.length && <Card><div className="text-center text-sm">🏁 Tüm görevler tamamlandı! Tebrikler patron.</div></Card>}
      </div>
    </div>
  );
}

export function StatsPanel() {
  const g = useGame((s) => s.game);
  const [range, setRange] = useState<'7' | '30'>('7');
  const hist = g.history.slice(-Number(range));
  const revenue = (d: (typeof hist)[number]) => sumRecord(d.income) - d.income.quest;
  // weekly aggregates
  const weeks: { label: string; revenue: number; profit: number; customers: number }[] = [];
  for (const d of g.history) {
    const w = Math.ceil(d.day / 7);
    let row = weeks.find((x) => x.label === `H${w}`);
    if (!row) weeks.push((row = { label: `H${w}`, revenue: 0, profit: 0, customers: 0 }));
    row.revenue += revenue(d);
    row.profit += sumRecord(d.income) - sumRecord(d.expense);
    row.customers += d.customers;
  }
  const avgSat = g.today.satisfactionCount ? g.today.satisfactionSum / g.today.satisfactionCount : g.satisfaction;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Toplam müşteri" value={num(g.stats.totalCustomers)} />
        <Stat label="Toplam ciro" value={tl(g.stats.totalRevenue)} />
        <Stat label="Satılan yakıt" value={`${num(g.stats.totalLiters)} L`} />
        <Stat label="En iyi gün" value={tl(g.stats.bestDayRevenue)} />
        <Stat label="Memnuniyet" value={`%${Math.round(g.satisfaction)}`} sub={`Bugün ort. %${Math.round(avgSat)}`} />
        <Stat label="İtibar" value={`%${Math.round(g.reputation)}`} />
        <Stat label="Yıkama / Servis" value={`${num(g.stats.totalWashes)} / ${num(g.stats.totalServices)}`} />
        <Stat label="Market ürünü" value={num(g.stats.totalMarketSales)} />
      </div>
      <Tabs tabs={[{ id: '7', label: 'Son 7 gün' }, { id: '30', label: 'Son 30 gün' }]} value={range} onChange={setRange} />
      <Card title="Günlük ciro">
        <MiniBars data={hist.map((d) => ({ label: `G${d.day}`, value: revenue(d) }))} format={(v) => tl(v)} />
      </Card>
      <Card title="Günlük müşteri">
        <MiniBars data={hist.map((d) => ({ label: `G${d.day}`, value: d.customers }))} color="#38bdf8" />
      </Card>
      <Card title="Yakıt satışı (litre)">
        <MiniBars data={hist.map((d) => ({ label: `G${d.day}`, value: sumRecord(d.litersSold) }))} color="#22c55e" format={(v) => `${num(v)} L`} />
        <div className="mt-2 flex gap-3 text-[11px]">
          {FUEL_TYPES.map((f) => (
            <span key={f} style={{ color: FUELS[f].color }}>
              {FUELS[f].name}: {num(hist.reduce((a, d) => a + d.litersSold[f], 0))} L
            </span>
          ))}
        </div>
      </Card>
      <Card title="Haftalık rapor">
        {!weeks.length && <div className="text-xs text-slate-500">İlk hafta tamamlandığında burada görünecek.</div>}
        <div className="space-y-1">
          {weeks.slice(-8).map((w) => (
            <div key={w.label} className="grid grid-cols-4 gap-2 border-b border-slate-700/40 py-1 text-xs">
              <span className="font-semibold">Hafta {w.label.slice(1)}</span>
              <span className="tabular-nums">{tl(w.revenue)}</span>
              <span className={`tabular-nums ${w.profit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{tl(w.profit)}</span>
              <span className="tabular-nums text-slate-300">{num(w.customers)} müşteri</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export function SettingsPanel() {
  const g = useGame((s) => s.game);
  const rename = useGame((s) => s.rename);
  const save = useGame((s) => s.save);
  const newGame = useGame((s) => s.newGame);
  const importGame = useGame((s) => s.importGame);
  const lastSaved = useGame((s) => s.ui.lastSaved);
  const toast = useGame((s) => s.toast);
  const [name, setName] = useState(g.stationName);
  const [code, setCode] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  return (
    <div className="space-y-3">
      <Card title="🎓 Oyun rehberi">
        <div className="text-xs text-slate-400">Arayüzü adım adım tanıtan rehberi tekrar izle.</div>
        <Button className="mt-2" onClick={() => useGame.getState().startTour()}>Rehberi başlat</Button>
      </Card>
      <Card title="İstasyon adı">
        <div className="flex gap-2">
          <input value={name} maxLength={32} onChange={(e) => setName(e.target.value)} className="h-9 flex-1 rounded-lg border border-slate-600 bg-slate-900 px-2 text-sm outline-none focus:border-amber-500" />
          <Button onClick={() => rename(name)}>Kaydet</Button>
        </div>
      </Card>
      <Card title="Kayıt">
        <div className="text-xs text-slate-400">Oyun her 20 saniyede, gün sonunda ve sekme kapanırken otomatik kaydedilir. Bir önceki kayıt yedek olarak saklanır.</div>
        <div className="mt-1 text-xs">Son kayıt: {lastSaved ? new Date(lastSaved).toLocaleTimeString('tr-TR') : '—'}</div>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button onClick={() => { save(); toast('Oyun kaydedildi', 'success'); }}>Şimdi kaydet</Button>
          <Button
            variant="secondary"
            onClick={async () => {
              const c = exportSave(useGame.getState().company);
              try {
                await navigator.clipboard.writeText(c);
                toast('Kayıt kodu panoya kopyalandı', 'success');
              } catch {
                setCode(c);
                toast('Kod aşağıdaki kutuya yazıldı', 'info');
              }
            }}
          >
            Dışa aktar
          </Button>
        </div>
        <textarea value={code} onChange={(e) => setCode(e.target.value)} placeholder="Kayıt kodunu buraya yapıştır" className="mt-2 h-20 w-full rounded-lg border border-slate-600 bg-slate-900 p-2 text-[10px] outline-none focus:border-amber-500" />
        <Button variant="secondary" small disabled={!code.trim()} onClick={() => importGame(code)}>İçe aktar</Button>
      </Card>
      <Card title="Kontroller">
        <ul className="list-disc space-y-0.5 pl-4 text-xs text-slate-300">
          <li>Fare: sol tık sürükle = kaydır, sağ tık sürükle = döndür, tekerlek = yakınlaştır</li>
          <li>Dokunmatik: tek parmak kaydır, iki parmak döndür/yakınlaştır</li>
          <li>WASD / oklar: kamera, Q/E: döndür, Z/X: yakınlaştır</li>
          <li>Boşluk: duraklat · [ ]: hız · 1–8: menüler · Esc: kapat</li>
          <li>Binalara tıklayarak ilgili menüyü açabilirsin</li>
        </ul>
      </Card>
      <TestModeCard />
      <Card title="Hakkında">
        <div className="text-xs text-slate-400">
          3D modeller: <b className="text-slate-200">Car Kit, City Kit (Commercial, Suburban, Industrial, Roads)</b> — Kenney (www.kenney.nl), CC0 lisansı. Otobüs, tanker ve istasyon yapıları oyuna özel prosedürel modellerdir.
        </div>
      </Card>
      <Card title="Yeni oyun">
        {confirmReset ? (
          <div className="flex items-center gap-2">
            <span className="text-xs text-rose-300">Mevcut ilerleme silinecek (yedek saklanır). Emin misin?</span>
            <Button variant="danger" small onClick={() => { newGame(); setConfirmReset(false); }}>Evet, il/ilçe seç</Button>
            <Button variant="ghost" small onClick={() => setConfirmReset(false)}>Vazgeç</Button>
          </div>
        ) : (
          <Button variant="danger" onClick={() => setConfirmReset(true)}>Yeni oyun başlat</Button>
        )}
      </Card>
    </div>
  );
}

function TestModeCard() {
  const cheats = useGame((s) => s.company.cheats);
  const setCheat = useGame((s) => s.setCheat);
  const rows: { key: 'infiniteMoney' | 'unlockAll'; label: string; hint: string }[] = [
    { key: 'infiniteMoney', label: 'Sınırsız para', hint: 'Kasa 1 milyar ₺ altına düşmez.' },
    { key: 'unlockAll', label: 'Tüm seviye kilitlerini aç', hint: 'Geliştirme ve bölgelerde seviye şartı aranmaz.' },
  ];
  return (
    <Card title="🧪 Test modu" right={<span className="text-[10px] text-slate-400">Sadece bu kayıtta</span>}>
      <div className="space-y-2">
        {rows.map((r) => {
          const on = !!cheats?.[r.key];
          return (
            <button key={r.key} type="button" onClick={() => setCheat(r.key, !on)} className="flex w-full items-center gap-3 rounded-lg bg-slate-900/60 p-2 text-left">
              <span className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? 'bg-amber-500' : 'bg-slate-600'}`}>
                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? 'left-[1.4rem]' : 'left-0.5'}`} />
              </span>
              <span>
                <span className="block text-sm font-semibold">{r.label}</span>
                <span className="block text-[11px] text-slate-400">{r.hint}</span>
              </span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}

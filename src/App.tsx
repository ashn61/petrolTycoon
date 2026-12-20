import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { acquireTabLock, takeOver } from './game/tabLock';
import { useGame, type PanelId } from './game/store';
import { engine } from './game/engine';
import { sumRecord } from './game/derived';
import { BottomNav, QuestTracker, Toasts, TopBar, useShortcuts } from './ui/Hud';
import { StationPanel } from './ui/panels/StationPanel';
import { FinancePanel, LedgerTable } from './ui/panels/FinancePanel';
import { StaffPanel } from './ui/panels/StaffPanel';
import { MarketPanel } from './ui/panels/MarketPanel';
import { UpgradesPanel } from './ui/panels/UpgradesPanel';
import { SuppliersPanel } from './ui/panels/SuppliersPanel';
import { QuestsPanel, SettingsPanel, StatsPanel } from './ui/panels/MiscPanels';
import { Button, Stat, num, tl } from './ui/kit';
import { MapPanel } from './ui/panels/MapPanel';
import { RivalsPanel } from './ui/panels/RivalsPanel';
import { Tutorial } from './ui/Tutorial';
import { NewGameScreen } from './ui/NewGame';
import { Icon, type IconName } from './ui/icons';

const GameCanvas = lazy(() => import('./scene/GameCanvas'));

const PANELS: Record<PanelId, { title: string; icon: IconName; render: () => ReactNode }> = {
  istasyon: { title: 'İstasyon', icon: 'pump', render: () => <StationPanel /> },
  finans: { title: 'Finans', icon: 'wallet', render: () => <FinancePanel /> },
  personel: { title: 'Personel', icon: 'staff', render: () => <StaffPanel /> },
  market: { title: 'Market', icon: 'store', render: () => <MarketPanel /> },
  gelistirme: { title: 'Geliştirmeler', icon: 'build', render: () => <UpgradesPanel /> },
  tedarik: { title: 'Tedarikçiler', icon: 'tanker', render: () => <SuppliersPanel /> },
  harita: { title: 'Harita & Bölgeler', icon: 'map', render: () => <MapPanel /> },
  rekabet: { title: 'Rekabet', icon: 'podium', render: () => <RivalsPanel /> },
  gorevler: { title: 'Görevler', icon: 'trophy', render: () => <QuestsPanel /> },
  istatistik: { title: 'İstatistikler', icon: 'chart', render: () => <StatsPanel /> },
  ayarlar: { title: 'Ayarlar', icon: 'gear', render: () => <SettingsPanel /> },
};

function PanelHost() {
  const panel = useGame((s) => s.ui.panel);
  const open = useGame((s) => s.openPanel);
  const [expanded, setExpanded] = useState(false);
  const touchY = useRef<number | null>(null);
  useEffect(() => setExpanded(false), [panel]);
  if (!panel) return null;
  const p = PANELS[panel];
  // swipe on the header: up = expand, down = shrink / close (phones)
  const onTouchStart = (e: React.TouchEvent) => (touchY.current = e.touches[0].clientY);
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchY.current == null) return;
    const dy = e.changedTouches[0].clientY - touchY.current;
    touchY.current = null;
    if (dy < -40) setExpanded(true);
    else if (dy > 40) {
      if (expanded) setExpanded(false);
      else open(null);
    }
  };
  return (
    <aside
      data-tour="panel"
      className={`glass pointer-events-auto absolute inset-x-0 bottom-[calc(3.6rem+env(safe-area-inset-bottom))] z-20 flex flex-col rounded-t-2xl border-t border-slate-600/70 shadow-[0_-8px_30px_rgba(0,0,0,0.45)] transition-[height] duration-200 sm:top-[3.6rem] sm:h-auto sm:rounded-none lg:bottom-24 lg:left-auto lg:right-3 lg:top-[4.3rem] lg:w-[30rem] lg:rounded-2xl lg:border ${
        expanded ? 'h-[calc(100dvh-3.6rem-env(safe-area-inset-bottom)-env(safe-area-inset-top)-0.5rem)]' : 'h-[58dvh]'
      }`}
    >
      <div className="touch-none select-none border-b border-slate-700/60 sm:touch-auto" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <button type="button" onClick={() => setExpanded((x) => !x)} className="mx-auto mt-1.5 block h-1.5 w-12 rounded-full bg-slate-500 sm:hidden" aria-label={expanded ? 'Küçült' : 'Genişlet'} />
        <div className="flex items-center justify-between px-4 py-2 sm:py-2.5">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30">
              <Icon name={p.icon} className="h-[18px] w-[18px]" />
            </span>
            {p.title}
          </h2>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => setExpanded((x) => !x)} className="rounded-lg px-2 py-1 text-slate-300 hover:bg-slate-700 sm:hidden" aria-label="Boyut">
              {expanded ? '▾' : '▴'}
            </button>
            {panel !== 'ayarlar' && (
              <button type="button" onClick={() => open('ayarlar')} className="hidden rounded-lg px-2 py-1 text-slate-400 hover:bg-slate-700 sm:block" title="Ayarlar">
                ⚙️
              </button>
            )}
            <button type="button" onClick={() => open(null)} className="rounded-lg px-2.5 py-1 text-lg leading-none text-slate-300 hover:bg-slate-700" title="Kapat (Esc)">
              ✕
            </button>
          </div>
        </div>
      </div>
      <div className="scroll-thin flex-1 overflow-y-auto overscroll-contain p-3">{p.render()}</div>
    </aside>
  );
}

function TabBlocked({ onTakeOver }: { onTakeOver: () => void }) {
  return (
    <div className="absolute inset-0 z-[60] flex items-center justify-center bg-slate-950/90 p-4">
      <div className="glass max-w-sm rounded-2xl border border-slate-600 p-5 text-center">
        <div className="text-4xl">🗂️</div>
        <h2 className="mt-2 text-lg font-bold">Oyun başka bir sekmede açık</h2>
        <p className="mt-1 text-sm text-slate-300">İlerlemenin bozulmaması için oyun aynı anda tek sekmede çalışır.</p>
        <Button className="mt-4" onClick={onTakeOver}>Bu sekmede oyna</Button>
      </div>
    </div>
  );
}

function ReportModal() {
  const report = useGame((s) => s.ui.report);
  const close = useGame((s) => s.closeReport);
  const history = useGame((s) => s.game.history);
  if (!report) return null;
  const l = report.ledger;
  const sat = l.satisfactionCount ? l.satisfactionSum / l.satisfactionCount : 0;
  const week = history.filter((d) => d.day > l.day - 7 && d.day <= l.day);
  const weekRevenue = week.reduce((a, d) => a + sumRecord(d.income) - d.income.quest, 0);
  const weekProfit = week.reduce((a, d) => a + sumRecord(d.income) - sumRecord(d.expense), 0);
  return (
    <div className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-black/50 p-3" onClick={close}>
      <div className="glass scroll-thin max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-700 p-4" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-bold">📊 Gün {l.day} Raporu</h2>
        <div className="my-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Müşteri" value={num(l.customers)} />
          <Stat label="Kaçan müşteri" value={num(l.lostCustomers)} tone={l.lostCustomers > 10 ? 'text-rose-400' : 'text-slate-100'} />
          <Stat label="Yakıt" value={`${num(sumRecord(l.litersSold))} L`} />
          <Stat label="Memnuniyet" value={`%${Math.round(sat)}`} />
        </div>
        <LedgerTable ledger={l} />
        {report.weekly && (
          <div className="mt-3 rounded-xl border border-amber-500/50 bg-amber-500/10 p-3">
            <div className="text-sm font-bold text-amber-300">📅 Haftalık özet (Hafta {Math.ceil(l.day / 7)})</div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              <Stat label="Ciro" value={tl(weekRevenue)} />
              <Stat label="Net" value={tl(weekProfit)} tone={weekProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'} />
              <Stat label="Müşteri" value={num(week.reduce((a, d) => a + d.customers, 0))} />
            </div>
          </div>
        )}
        <div className="mt-4 flex justify-end">
          <Button onClick={close}>Devam et</Button>
        </div>
      </div>
    </div>
  );
}

function GameOver() {
  const over = useGame((s) => s.game.gameOver);
  const newGame = useGame((s) => s.newGame);
  if (!over) return null;
  return (
    <div className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-black/70 p-3">
      <div className="glass max-w-sm rounded-2xl border border-rose-600 p-5 text-center">
        <div className="text-4xl">💥</div>
        <h2 className="mt-2 text-xl font-bold">İflas ettin</h2>
        <p className="mt-1 text-sm text-slate-300">Kasa 3 gün üst üste ekside kaldı. Daha temkinli yatırım yapmayı ve kredi kullanmayı dene.</p>
        <Button className="mt-4" onClick={newGame}>Yeni oyun</Button>
      </div>
    </div>
  );
}

function Loading() {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-900">
      <div className="text-5xl">⛽</div>
      <div className="text-lg font-bold">Petrol Station Tycoon</div>
      <div className="h-1.5 w-48 overflow-hidden rounded-full bg-slate-700">
        <div className="h-full w-1/2 animate-pulse rounded-full bg-amber-500" />
      </div>
    </div>
  );
}

const lockHandlers = {
  onAcquire: () => {
    useGame.getState().reloadFromSave(); // pick up progress saved by another tab
    engine.start();
  },
  onRelease: () => {
    useGame.getState().save();
    engine.stop();
  },
};

export default function App() {
  useShortcuts();
  const [active, setActive] = useState<boolean | null>(null);
  useEffect(() => {
    acquireTabLock(lockHandlers, setActive);
  }, []);
  return (
    <div className="relative h-dvh w-full overflow-hidden text-slate-100">
      <div className="absolute inset-0">
        <Suspense fallback={<Loading />}>
          <GameCanvas />
        </Suspense>
      </div>
      <div className="pointer-events-none absolute inset-0">
        <TopBar />
        <QuestTracker />
        <Toasts />
        <PanelHost />
        <BottomNav />
        <ReportModal />
        <GameOver />
        <Tutorial />
        <NewGameScreen />
      </div>
      {active === false && <TabBlocked onTakeOver={() => takeOver(lockHandlers, setActive)} />}
    </div>
  );
}


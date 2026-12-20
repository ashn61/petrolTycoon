import { useEffect, type ReactNode } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useGame, type PanelId } from '../game/store';
import { dayOf, formatClock, isNight, levelOf, sumRecord, weekdayName, xpForLevel } from '../game/derived';
import { regionOf } from '../game/config/regions';
import { DISTRICT_MAP } from '../game/world/turkey';

const districtShort = (id: number) => DISTRICT_MAP.get(id)?.name ?? '';
import { Icon, WEATHER_ICON, type IconName } from './icons';
import { SPEEDS, WEATHER } from '../game/config/balance';
import { QUESTS } from '../game/config/content';
import { tl, num, Bar } from './kit';

export const NAV: { id: PanelId; label: string; short: string; icon: IconName; key: string }[] = [
  { id: 'istasyon', label: 'İstasyon', short: 'Pompa', icon: 'pump', key: '1' },
  { id: 'finans', label: 'Finans', short: 'Finans', icon: 'wallet', key: '2' },
  { id: 'personel', label: 'Personel', short: 'Ekip', icon: 'staff', key: '3' },
  { id: 'market', label: 'Market', short: 'Market', icon: 'store', key: '4' },
  { id: 'gelistirme', label: 'Geliştirmeler', short: 'Yatırım', icon: 'build', key: '5' },
  { id: 'tedarik', label: 'Tedarikçiler', short: 'Tedarik', icon: 'tanker', key: '6' },
  { id: 'harita', label: 'Harita', short: 'Harita', icon: 'map', key: '7' },
  { id: 'rekabet', label: 'Rekabet', short: 'Rakip', icon: 'podium', key: '0' },
  { id: 'gorevler', label: 'Görevler', short: 'Görev', icon: 'trophy', key: '8' },
  { id: 'istatistik', label: 'İstatistikler', short: 'Rapor', icon: 'chart', key: '9' },
];

/** Brand medallion: amber rounded badge with the pump glyph. */
export function BrandBadge({ size = 'h-9 w-9' }: { size?: string }) {
  return (
    <span className={`${size} relative flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 text-slate-950 shadow-[inset_0_-2px_0_rgba(0,0,0,0.25),0_2px_8px_rgba(245,158,11,0.35)] ring-1 ring-amber-300/60`}>
      <svg viewBox="0 0 24 24" className="h-[62%] w-[62%]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <rect x="4" y="3" width="9.5" height="18" rx="2" fill="currentColor" fillOpacity=".15" />
        <rect x="6.2" y="5.5" width="5" height="4" rx="1" fill="currentColor" stroke="none" />
        <path d="M3 21h11.5M13.5 8h2a2 2 0 0 1 2 2v6.3a1.5 1.5 0 0 0 3 0V8.3L18.2 5.6" />
      </svg>
    </span>
  );
}

/** Station name + switcher (opens the map when the company has more than one site). */
function StationSwitch({ compact }: { compact?: boolean }) {
  const d = useGame(useShallow((s) => ({ name: s.game.stationName, region: s.game.regionId, idList: s.company.stations.map((x) => x.stationId).join('|'), active: s.company.activeStation, company: s.company.companyName })));
  const sw = useGame((s) => s.switchStation);
  const open = useGame((s) => s.openPanel);
  const ids = d.idList.split('|');
  const cycle = (dir: number) => {
    const i = ids.indexOf(d.active);
    sw(ids[(i + dir + ids.length) % ids.length]);
  };
  const r = regionOf(d.region);
  return (
    <div className="flex min-w-0 items-center gap-1">
      {ids.length > 1 && !compact && (
        <button type="button" onClick={() => cycle(-1)} className="h-7 w-6 rounded-md text-slate-300 hover:bg-slate-700" aria-label="Önceki istasyon">‹</button>
      )}
      <button type="button" onClick={() => open('harita')} className="min-w-0 text-left leading-tight" title="Harita / istasyon değiştir">
        <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-amber-400 sm:text-[10px]">
          <span className="truncate">{districtShort(r.district)} · {r.short}{ids.length > 1 ? ` · ${ids.indexOf(d.active) + 1}/${ids.length}` : ''}</span>
          <span className="text-slate-400">▾</span>
        </div>
        <div className={`truncate font-bold ${compact ? 'max-w-[7.5rem] text-[11px]' : 'max-w-44 text-sm'}`}>{d.name}</div>
      </button>
      {ids.length > 1 && !compact && (
        <button type="button" onClick={() => cycle(1)} className="h-7 w-6 rounded-md text-slate-300 hover:bg-slate-700" aria-label="Sonraki istasyon">›</button>
      )}
    </div>
  );
}

export function TopBar() {
  const d = useGame(
    useShallow((s) => ({
      money: s.game.money,
      income: sumRecord(s.game.today.income),
      expense: sumRecord(s.game.today.expense),
      customers: s.game.today.customers,
      xp: s.game.xp,
      time: s.game.time,
      weather: s.game.weather,
      speed: s.company.speed,
      sat: s.game.satisfaction,
      name: s.game.stationName,
      rank: s.company.standing?.rank ?? 1,
      total: s.company.standing?.total ?? 1,
    })),
  );
  const setSpeed = useGame((s) => s.setSpeed);
  const openPanel = useGame((s) => s.openPanel);
  const startTour = useGame((s) => s.startTour);
  const level = levelOf(d.xp);
  const cur = xpForLevel(level);
  const next = xpForLevel(level + 1);
  const w = WEATHER[d.weather];
  const night = isNight(d.time);
  const satTone = d.sat >= 75 ? 'text-emerald-400' : d.sat >= 55 ? 'text-amber-300' : 'text-rose-400';
  return (
    <div className="glass safe-top pointer-events-auto absolute inset-x-0 top-0 z-20 border-b border-slate-700/60">
      {/* ---------- phone (portrait) layout ---------- */}
      <div className="sm:hidden">
        <div className="flex items-center gap-2 px-2 pt-1.5">
          <button type="button" onClick={() => openPanel('harita')} aria-label="Harita">
            <BrandBadge size="h-9 w-9" />
          </button>
          <div className="min-w-0 flex-1">
            <StationSwitch compact />
            <button type="button" data-tour="money" onClick={() => openPanel('finans')} className={`block truncate text-[15px] font-extrabold leading-tight tabular-nums ${d.money < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
              {tl(d.money)}
            </button>
          </div>
          <div className="text-right leading-tight">
            <div className="text-[9px] text-slate-400">Gün {dayOf(d.time)}</div>
            <div className="flex items-center gap-1 text-sm font-bold tabular-nums">
              {formatClock(d.time)} <WeatherIcon weather={d.weather} night={night} title={w.name} />
            </div>
          </div>
          <SpeedButtons speed={d.speed} setSpeed={setSpeed} compact />
          <button type="button" onClick={() => openPanel('ayarlar')} className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-slate-300" aria-label="Ayarlar">
            <Icon name="gear" className="h-5 w-5" />
          </button>
        </div>
        <div className="grid grid-cols-6 gap-1 px-1.5 pb-1.5 pt-1">
          <Chip icon="income" label="Gelir" value={short(d.income)} tone="text-sky-300" onClick={() => openPanel('finans')} />
          <Chip icon="expense" label="Gider" value={short(d.expense)} tone="text-rose-300" onClick={() => openPanel('finans')} />
          <Chip icon="car" label="Müşteri" value={num(d.customers)} onClick={() => openPanel('istatistik')} />
          <Chip icon="smile" label="Memnun." value={`%${Math.round(d.sat)}`} tone={satTone} onClick={() => openPanel('istatistik')} />
          <Chip tour="rank" icon="podium" label="Sıra" value={`${d.rank}/${d.total}`} tone={d.rank === 1 ? 'text-amber-300' : 'text-slate-100'} onClick={() => openPanel('rekabet')} />
          <Chip icon="star" label={`Sv. ${level}`} value={<Bar value={(d.xp - cur) / (next - cur)} color="bg-amber-500" className="mt-1.5" />} tone="text-amber-400" onClick={() => openPanel('gorevler')} />
        </div>
      </div>
      {/* ---------- tablet / desktop layout ---------- */}
      <div className="hidden items-center gap-2 overflow-x-auto px-2 py-1.5 scroll-thin sm:flex sm:gap-3 sm:px-3">
        <div className="flex shrink-0 items-center gap-2 pr-1">
          <button type="button" onClick={() => openPanel('ayarlar')} title="Petrol Station Tycoon — Ayarlar">
            <BrandBadge size="h-10 w-10" />
          </button>
          <StationSwitch />
        </div>
        <div className="h-8 w-px shrink-0 bg-slate-700/70" />
        <HudItem tour="money" label="Kasa" value={tl(d.money)} tone={d.money < 0 ? 'text-rose-400' : 'text-emerald-400'} onClick={() => openPanel('finans')} />
        <HudItem label="Günlük gelir" value={tl(d.income)} tone="text-sky-300" onClick={() => openPanel('finans')} />
        <HudItem label="Günlük gider" value={tl(d.expense)} tone="text-rose-300" onClick={() => openPanel('finans')} />
        <HudItem label="Müşteri" value={num(d.customers)} onClick={() => openPanel('istatistik')} />
        <HudItem label="Memnuniyet" value={`%${Math.round(d.sat)}`} tone={satTone} onClick={() => openPanel('istatistik')} />
        <HudItem tour="rank" label="Sıralama" value={`${d.rank}. / ${d.total}`} tone={d.rank === 1 ? 'text-amber-300' : 'text-slate-100'} onClick={() => openPanel('rekabet')} />
        <button type="button" onClick={() => openPanel('gorevler')} className="shrink-0 rounded-lg px-2 py-1 text-left hover:bg-slate-700/50">
          <div className="text-[10px] uppercase tracking-wide text-slate-400">Seviye</div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-amber-400">{level}</span>
            <Bar value={(d.xp - cur) / (next - cur)} color="bg-amber-500" className="w-14" />
          </div>
        </button>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <div className="text-right leading-tight">
            <div className="text-[10px] text-slate-400">
              Gün {dayOf(d.time)} · {weekdayName(d.time)}
            </div>
            <div className="text-sm font-bold tabular-nums">
              <span className="inline-flex items-center gap-1">{formatClock(d.time)} <WeatherIcon weather={d.weather} night={night} title={w.name} /></span>
            </div>
          </div>
          <SpeedButtons speed={d.speed} setSpeed={setSpeed} />
          <button type="button" onClick={startTour} className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-700" aria-label="Rehber" title="Oyun rehberi">
            <Icon name="help" className="h-5 w-5" />
          </button>
          <button type="button" onClick={() => openPanel('ayarlar')} className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-700" aria-label="Ayarlar">
            <Icon name="gear" className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}

const short = (n: number) => {
  const a = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (a >= 1_000_000) return `${sign}${(a / 1_000_000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}M ₺`;
  if (a >= 10_000) return `${sign}${Math.round(a / 1000)}B ₺`;
  return `${sign}${Math.round(a).toLocaleString('tr-TR')} ₺`;
};

function WeatherIcon({ weather, night, title }: { weather: string; night: boolean; title: string }) {
  const name = night && (weather === 'gunesli' || weather === 'bulutlu') ? 'moon' : WEATHER_ICON[weather] ?? 'sun';
  return <Icon name={name} className="h-4 w-4 shrink-0" title={title} />;
}

function Chip({ icon, label, value, tone = 'text-slate-100', onClick, tour }: { icon: IconName; label: string; value: ReactNode; tone?: string; onClick?: () => void; tour?: string }) {
  return (
    <button type="button" data-tour={tour} onClick={onClick} className="min-w-0 rounded-md bg-slate-900/60 px-1.5 py-1 text-left ring-1 ring-white/5 active:bg-slate-700">
      <div className={`flex items-center gap-1 truncate text-[9px] uppercase tracking-wide ${label.startsWith('Sv.') ? 'font-bold text-amber-400' : 'text-slate-400'}`}>
        <Icon name={icon} className="h-3 w-3 shrink-0" />
        <span className="truncate">{label}</span>
      </div>
      <div className={`truncate text-xs font-bold tabular-nums ${tone}`}>{value}</div>
    </button>
  );
}

function SpeedButtons({ speed, setSpeed, compact }: { speed: number; setSpeed: (s: number) => void; compact?: boolean }) {
  // phones: pause + 1x/2x/4x/8x still fit (5 x 30px)
  return (
    <div data-tour="speed" className="flex shrink-0 rounded-lg bg-slate-900/70 p-0.5">
      {SPEEDS.map((sp) => (
        <button
          key={sp}
          type="button"
          onClick={() => setSpeed(sp)}
          title={sp === 0 ? 'Duraklat (Boşluk)' : `${sp}x hız`}
          className={`${compact ? 'h-8 w-[1.9rem] text-[11px]' : 'h-7 min-w-7 px-1.5 text-xs'} rounded-md font-bold ${speed === sp ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-700'}`}
        >
          {sp === 0 ? <Icon name="pause" className="mx-auto h-3.5 w-3.5" /> : `${sp}x`}
        </button>
      ))}
    </div>
  );
}

function HudItem({ label, value, tone = 'text-slate-100', onClick, tour }: { label: string; value: string; tone?: string; onClick?: () => void; tour?: string }) {
  return (
    <button type="button" data-tour={tour} onClick={onClick} className="shrink-0 rounded-lg px-2 py-1 text-left hover:bg-slate-700/50">
      <div className="text-[10px] uppercase tracking-wide text-slate-400">{label}</div>
      <div className={`text-sm font-bold tabular-nums ${tone}`}>{value}</div>
    </button>
  );
}

export function BottomNav() {
  const panel = useGame((s) => s.ui.panel);
  const toggle = useGame((s) => s.togglePanel);
  return (
    <nav className="glass safe-bottom pointer-events-auto absolute inset-x-0 bottom-0 z-30 border-t border-slate-700/60 lg:inset-x-auto lg:bottom-3 lg:left-1/2 lg:-translate-x-1/2 lg:rounded-2xl lg:border">
      <div className="grid grid-cols-10 gap-0.5 px-1 py-1 lg:flex lg:gap-1 lg:px-2">
        {NAV.map((n) => (
          <button
            key={n.id}
            type="button"
            data-tour={`nav-${n.id}`}
            onClick={() => toggle(n.id)}
            title={`${n.label} (${n.key})`}
            className={`group relative flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-0 py-1.5 transition lg:min-w-[4.6rem] lg:px-2 ${panel === n.id ? 'bg-gradient-to-b from-amber-400 to-amber-600 text-slate-950 shadow-[0_2px_10px_rgba(245,158,11,0.35)]' : 'text-slate-300 hover:bg-slate-700/60'}`}
          >
            <Icon name={n.icon} className="h-6 w-6 transition group-active:scale-90" />
            <span className="w-full truncate text-center text-[9px] font-semibold sm:hidden">{n.short}</span>
            <span className="hidden w-full truncate text-center text-[11px] font-semibold sm:block">{n.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}

export function QuestTracker() {
  const q = useGame(
    useShallow((s) => {
      const quest = QUESTS[s.game.quests.index];
      return quest ? { title: quest.title, progress: quest.progress(s.game), label: quest.progressLabel(s.game), reward: quest.reward } : null;
    }),
  );
  const open = useGame((s) => s.openPanel);
  const panel = useGame((s) => s.ui.panel);
  if (!q) return null;
  const pct = Math.round(Math.min(1, q.progress) * 100);
  return (
    <>
      {/* phone: game-style quest ribbon (hidden while a sheet is open) */}
      {!panel && (
        <button
          type="button"
          data-tour="quest"
          onClick={() => open('gorevler')}
          className="pointer-events-auto absolute left-2 right-2 top-[calc(6.5rem+env(safe-area-inset-top))] z-10 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-gradient-to-r from-slate-900/95 via-slate-900/90 to-amber-950/90 py-1 pl-1 pr-2 text-left shadow-lg backdrop-blur sm:hidden"
        >
          <QuestMedal />
          <div className="min-w-0 flex-1">
            <div className="text-[8.5px] font-bold uppercase tracking-widest text-amber-400">Görev</div>
            <div className="truncate text-[11.5px] font-semibold leading-tight">{q.title}</div>
            <div className="mt-0.5 h-1 overflow-hidden rounded-full bg-slate-700">
              <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500" style={{ width: `${pct}%` }} />
            </div>
          </div>
          <span className="shrink-0 rounded-lg bg-emerald-500/15 px-1.5 py-1 text-[10.5px] font-bold text-emerald-300 ring-1 ring-emerald-500/30">+{num(q.reward)} ₺</span>
        </button>
      )}
      <button
        type="button"
        data-tour="quest"
        onClick={() => open('gorevler')}
        className="pointer-events-auto absolute left-3 top-[4.6rem] z-10 hidden w-72 overflow-hidden rounded-xl border border-amber-500/40 bg-gradient-to-br from-slate-900/95 to-amber-950/85 text-left shadow-lg backdrop-blur sm:block"
      >
        <div className="flex items-center gap-2.5 p-2.5">
          <QuestMedal big />
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-bold uppercase tracking-widest text-amber-400">Aktif görev</div>
            <div className="text-xs font-semibold leading-snug">{q.title}</div>
          </div>
        </div>
        <div className="px-2.5 pb-2.5">
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-700">
            <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500" style={{ width: `${pct}%` }} />
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-slate-400">
            <span>{q.label}</span>
            <span className="font-bold text-emerald-400">Ödül +{num(q.reward)} ₺</span>
          </div>
        </div>
      </button>
    </>
  );
}

function QuestMedal({ big }: { big?: boolean }) {
  return (
    <span className={`${big ? 'h-10 w-10' : 'h-8 w-8'} flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-orange-600 text-slate-950 ring-2 ring-amber-200/40 shadow-[inset_0_-2px_0_rgba(0,0,0,0.25)]`}>
      <Icon name="trophy" className={big ? 'h-6 w-6' : 'h-5 w-5'} />
    </span>
  );
}

export function Toasts() {
  const toasts = useGame((s) => s.ui.toasts);
  const dismiss = useGame((s) => s.dismissToast);
  const color = { info: 'border-sky-500', success: 'border-emerald-500', warning: 'border-amber-500', danger: 'border-rose-500' };
  return (
    <div className="pointer-events-none absolute inset-x-2 top-[calc(10rem+env(safe-area-inset-top))] z-40 flex flex-col items-center gap-1.5 sm:inset-x-auto sm:right-3 sm:top-[4.5rem] sm:w-72 sm:items-stretch">
      {toasts.slice(-3).map((t) => (
        <button
          type="button"
          key={t.id}
          onClick={() => dismiss(t.id)}
          className={`glass pointer-events-auto w-full max-w-sm rounded-lg border-l-4 px-3 py-2 text-left text-xs shadow-lg ${color[t.kind]}`}
        >
          {t.text}
        </button>
      ))}
    </div>
  );
}

/** Global keyboard shortcuts: space pause, 1-8 panels, Esc close, +/- speed via [ ]. */
export function useShortcuts() {
  useEffect(() => {
    let prevSpeed = 1;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const st = useGame.getState();
      if (e.code === 'Space') {
        e.preventDefault();
        if (st.company.speed > 0) {
          prevSpeed = st.company.speed;
          st.setSpeed(0);
        } else st.setSpeed(prevSpeed || 1);
        return;
      }
      if (e.key === 'Escape') {
        if (st.ui.report) st.closeReport();
        else st.openPanel(null);
        return;
      }
      const nav = NAV.find((n) => n.key === e.key);
      if (nav) {
        st.togglePanel(nav.id);
        return;
      }
      if (e.key === ']' || e.key === '.') {
        const i = SPEEDS.indexOf(st.company.speed as (typeof SPEEDS)[number]);
        st.setSpeed(SPEEDS[Math.min(SPEEDS.length - 1, i + 1)]);
      }
      if (e.key === '[' || e.key === ',') {
        const i = SPEEDS.indexOf(st.company.speed as (typeof SPEEDS)[number]);
        st.setSpeed(SPEEDS[Math.max(0, i - 1)]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

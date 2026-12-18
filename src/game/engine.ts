// Game loop: drives every station's world simulation and the company clock,
// independent of React rendering.

import { REAL_SECONDS_PER_GAME_MINUTE } from './config/balance';
import { useGame } from './store';
import { advanceClock } from './systems/time';
import { applyTo } from './lens';
import type { GameState } from './types';
import { worldFor, type SimContext } from './world/world';

const AUTOSAVE_REAL_MS = 20_000;

class Engine {
  private raf = 0;
  private last = 0;
  private pendingMinutes = 0;
  private lastSave = performance.now();
  private seenNotification = '';
  private running = false;
  private contexts = new Map<string, SimContext>();

  /** Precise game time including un-committed fraction (for smooth visuals). */
  preciseTime() {
    return useGame.getState().company.time + this.pendingMinutes;
  }

  private ctxFor(stationId: string): SimContext {
    let ctx = this.contexts.get(stationId);
    if (!ctx) {
      ctx = {
        get: () => useGame.getState().views[stationId],
        apply: (fn: (s: GameState) => GameState) => {
          try {
            const st = useGame.getState();
            st.setCompany(applyTo(st.company, stationId, fn));
          } catch (err) {
            console.error('[engine] Durum güncellemesi başarısız:', err);
          }
        },
      };
      this.contexts.set(stationId, ctx);
    }
    return ctx;
  }

  start() {
    if (this.running) return;
    this.running = true;
    const c = useGame.getState().company;
    this.seenNotification = c.notifications.at(-1)?.id ?? '';
    this.last = performance.now();
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      this.tick(dt, now);
    };
    this.raf = requestAnimationFrame(loop);

    document.addEventListener('visibilitychange', this.onHide);
    window.addEventListener('pagehide', this.onHide);
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.running = false;
    document.removeEventListener('visibilitychange', this.onHide);
    window.removeEventListener('pagehide', this.onHide);
  }

  private onHide = () => {
    if (document.visibilityState === 'hidden') useGame.getState().save();
  };

  private tick(realDt: number, now: number) {
    let c = useGame.getState().company;
    // test mode: the till never runs dry
    if (c.cheats?.infiniteMoney && c.money < 500_000_000) {
      useGame.getState().setCompany({ ...c, money: 1_000_000_000, negativeDays: 0 });
      c = useGame.getState().company;
    }
    if (c.speed > 0 && !c.gameOver) {
      try {
        const minutes = (realDt * c.speed) / REAL_SECONDS_PER_GAME_MINUTE;
        for (const st of c.stations) {
          const w = worldFor(st.stationId, st.regionId);
          if (w.clock === 0) w.clock = c.time;
          w.step(minutes, this.ctxFor(st.stationId));
        }
        this.pendingMinutes += minutes;
        // commit clock whenever a whole minute boundary is crossed
        const cur = useGame.getState().company.time;
        if (Math.floor(cur + this.pendingMinutes) > Math.floor(cur)) {
          const res = advanceClock(useGame.getState().company, this.pendingMinutes);
          this.pendingMinutes = 0;
          useGame.getState().setCompany(res.state);
          for (const st of res.state.stations) worldFor(st.stationId, st.regionId).clock = res.state.time;
          for (const r of res.dayReports) {
            useGame.getState().showReport(r.report, r.weekly);
            useGame.getState().save();
          }
        }
      } catch (err) {
        console.error('[engine] Simülasyon adımı başarısız:', err);
      }
    }
    this.flushNotifications();
    if (now - this.lastSave > AUTOSAVE_REAL_MS) {
      this.lastSave = now;
      useGame.getState().save();
    }
  }

  private flushNotifications() {
    const list = useGame.getState().company.notifications;
    const lastId = list.at(-1)?.id ?? '';
    if (lastId === this.seenNotification) return;
    const idx = list.findIndex((n) => n.id === this.seenNotification);
    const fresh = list.slice(idx + 1);
    this.seenNotification = lastId;
    for (const n of fresh.slice(-3)) useGame.getState().toast(n.text, n.kind);
  }
}

export const engine = new Engine();

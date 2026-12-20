// Central Zustand store. Holds the persisted CompanyState plus precomputed per-station
// views. UI calls actions; actions call pure system functions through the lens.

import { create } from 'zustand';
import { createInitialCompany } from './initialState';
import { loadGame, saveGame, deleteSave, importSave } from './save';
import { commit, view } from './lens';
import type { CompanyState, DayLedger, FuelType, GameState, MarketItemId, RegionId, UpgradeId } from './types';
import type { ActionResult } from './systems/common';
import * as eco from './systems/economy';
import * as staff from './systems/staff';
import { buyStation, switchStation } from './systems/stations';
import { acquireRival } from './systems/rivals';
import { resetWorlds } from './world/world';

export type PanelId = 'istasyon' | 'finans' | 'personel' | 'market' | 'gelistirme' | 'tedarik' | 'gorevler' | 'istatistik' | 'harita' | 'rekabet' | 'ayarlar';

export interface Toast {
  id: number;
  text: string;
  kind: 'info' | 'success' | 'warning' | 'danger';
}

interface UiState {
  panel: PanelId | null;
  report: { ledger: DayLedger; weekly: boolean } | null;
  toasts: Toast[];
  lastSaved: number | null;
  /** increments whenever the camera should fly to the active station */
  focusTick: number;
  /** guided tour step (null = not running) */
  tour: number | null;
  /** game speed before the tour paused it */
  tourSpeed: number;
  /** start screen (province / district picker) opened for a new game */
  setup: boolean;
}

export interface Store {
  company: CompanyState;
  /** flat view of every station, keyed by stationId */
  views: Record<string, GameState>;
  /** flat view of the active station (what most panels show) */
  game: GameState;
  ui: UiState;
  // ui
  openPanel(p: PanelId | null): void;
  togglePanel(p: PanelId): void;
  showReport(ledger: DayLedger, weekly: boolean): void;
  closeReport(): void;
  toast(text: string, kind?: Toast['kind']): void;
  dismissToast(id: number): void;
  // engine
  setCompany(c: CompanyState): void;
  /** apply a view transform to one station (default: active) */
  applyStation(fn: (s: GameState) => GameState, stationId?: string): void;
  // game actions
  setSpeed(speed: number): void;
  setFuelPrice(f: FuelType, price: number): void;
  setMarketPrice(id: MarketItemId, price: number): void;
  setServicePrice(kind: 'wash' | 'service', price: number): void;
  orderFuel(f: FuelType, liters: number, supplierId: string): boolean;
  restockMarket(ids: MarketItemId[]): boolean;
  buyUpgrade(id: UpgradeId): boolean;
  hire(candidateId: string): boolean;
  fire(staffId: string): boolean;
  setSalary(staffId: string, salary: number): void;
  takeLoan(amount: number): boolean;
  repayLoan(amount: number): boolean;
  setAutoOrder(v: boolean): void;
  rename(name: string): void;
  renameCompany(name: string): void;
  setCheat(key: 'infiniteMoney' | 'unlockAll', on: boolean): void;
  buyStation(region: RegionId, name?: string): boolean;
  acquireRival(region: RegionId, name?: string): boolean;
  startTour(): void;
  setTourStep(step: number): void;
  endTour(): void;
  switchStation(stationId: string, focus?: boolean): void;
  save(): void;
  /** open the start screen */
  newGame(): void;
  /** start a fresh company in a district */
  startGame(companyName: string, district: number): void;
  closeSetup(): void;
  importGame(code: string): boolean;
  reloadFromSave(): void;
}

let toastId = 1;

function computeViews(c: CompanyState) {
  const views: Record<string, GameState> = {};
  for (const st of c.stations) views[st.stationId] = view(c, st.stationId);
  return { company: c, views, game: views[c.activeStation] ?? views[c.stations[0].stationId] };
}

function initialCompany(): CompanyState {
  const loaded = loadGame();
  if (loaded) {
    console.info('[save] Kayıt yüklendi');
    return loaded;
  }
  // no save yet: a paused placeholder until the player picks a district on the start screen
  return createInitialCompany(undefined, undefined, false);
}

export const useGame = create<Store>((set, get) => {
  const setCompany = (c: CompanyState) => set(computeViews(c));

  /** Runs a pure action on the active station; shows error toast on failure. */
  const run = (fn: (s: GameState) => ActionResult): boolean => {
    const { company } = get();
    const res = fn(view(company));
    if (!res.ok) {
      get().toast(res.error, 'danger');
      return false;
    }
    setCompany(commit(company, res.state));
    return true;
  };

  return {
    ...computeViews(initialCompany()),
    ui: { panel: null, report: null, toasts: [], lastSaved: null, focusTick: 0, tour: null, tourSpeed: 1, setup: false },

    openPanel: (p) => set((st) => ({ ui: { ...st.ui, panel: p } })),
    togglePanel: (p) => set((st) => ({ ui: { ...st.ui, panel: st.ui.panel === p ? null : p } })),
    showReport: (ledger, weekly) => set((st) => ({ ui: { ...st.ui, report: { ledger, weekly } } })),
    closeReport: () => set((st) => ({ ui: { ...st.ui, report: null } })),
    toast: (text, kind = 'info') => {
      const id = toastId++;
      set((st) => ({ ui: { ...st.ui, toasts: [...st.ui.toasts.slice(-4), { id, text, kind }] } }));
      setTimeout(() => get().dismissToast(id), 4500);
    },
    dismissToast: (id) => set((st) => ({ ui: { ...st.ui, toasts: st.ui.toasts.filter((t) => t.id !== id) } })),

    setCompany,
    applyStation: (fn, stationId) => {
      const { company } = get();
      const id = stationId ?? company.activeStation;
      setCompany(commit(company, fn(view(company, id))));
    },

    setSpeed: (speed) => {
      const c = get().company;
      if (!c.gameOver && c.setupDone) setCompany({ ...c, speed });
    },
    setFuelPrice: (f, p) => void run((s) => eco.setFuelPrice(s, f, p)),
    setMarketPrice: (id, p) => void run((s) => eco.setMarketPrice(s, id, p)),
    setServicePrice: (k, p) => void run((s) => eco.setServicePrice(s, k, p)),
    orderFuel: (f, l, sup) => run((s) => eco.orderFuel(s, f, l, sup)),
    restockMarket: (ids) => run((s) => eco.restockMarket(s, ids)),
    buyUpgrade: (id) => run((s) => eco.buyUpgrade(s, id)),
    hire: (id) => run((s) => staff.hireCandidate(s, id)),
    fire: (id) => run((s) => staff.fireStaff(s, id)),
    setSalary: (id, salary) => void run((s) => staff.setSalary(s, id, salary)),
    takeLoan: (a) => run((s) => eco.takeLoan(s, a)),
    repayLoan: (a) => run((s) => eco.repayLoan(s, a)),
    setAutoOrder: (v) => get().applyStation((s) => ({ ...s, autoOrder: v })),
    rename: (name) => get().applyStation((s) => ({ ...s, stationName: name.trim().slice(0, 32) || s.stationName })),
    renameCompany: (name) => {
      const c = get().company;
      setCompany({ ...c, companyName: name.trim().slice(0, 32) || c.companyName });
    },
    setCheat: (key, on) => {
      const c = get().company;
      const cheats = { ...c.cheats, [key]: on };
      setCompany({ ...c, cheats, money: key === 'infiniteMoney' && on ? Math.max(c.money, 1_000_000_000) : c.money, gameOver: false });
      get().save();
    },
    buyStation: (region, name) => {
      const res = buyStation(get().company, region, name);
      if (!res.ok) {
        get().toast(res.error, 'danger');
        return false;
      }
      setCompany(res.state);
      set((st) => ({ ui: { ...st.ui, focusTick: st.ui.focusTick + 1 } }));
      get().save();
      return true;
    },
    acquireRival: (region, name) => {
      const res = acquireRival(get().company, region, name);
      if (!res.ok) {
        get().toast(res.error, 'danger');
        return false;
      }
      setCompany(res.state);
      set((st) => ({ ui: { ...st.ui, focusTick: st.ui.focusTick + 1 } }));
      get().save();
      return true;
    },
    startTour: () => {
      const c = get().company;
      set((st) => ({ ui: { ...st.ui, tour: 0, tourSpeed: c.speed || 1, panel: null } }));
      setCompany({ ...c, speed: 0 });
    },
    setTourStep: (step) => set((st) => ({ ui: { ...st.ui, tour: step } })),
    endTour: () => {
      const c = get().company;
      const speed = get().ui.tourSpeed || 1;
      set((st) => ({ ui: { ...st.ui, tour: null, panel: null } }));
      setCompany({ ...c, tutorialDone: true, speed: c.gameOver ? 0 : speed });
      get().save();
    },
    switchStation: (id, focus = true) => {
      setCompany(switchStation(get().company, id));
      if (focus) set((st) => ({ ui: { ...st.ui, focusTick: st.ui.focusTick + 1 } }));
    },

    save: () => {
      if (!get().company.setupDone) return; // nothing to keep before a district was picked
      if (saveGame(get().company)) set((st) => ({ ui: { ...st.ui, lastSaved: Date.now() } }));
    },
    newGame: () => set((st) => ({ ui: { ...st.ui, setup: true, panel: null, report: null } })),
    closeSetup: () => set((st) => ({ ui: { ...st.ui, setup: false } })),
    startGame: (companyName, district) => {
      const tutorialDone = get().company.setupDone ? get().company.tutorialDone : false;
      deleteSave();
      resetWorlds();
      setCompany({ ...createInitialCompany(companyName.trim().slice(0, 32) || 'Yolüstü Petrol', district, true), tutorialDone });
      set((st) => ({ ui: { ...st.ui, setup: false, panel: null, report: null, tour: null, focusTick: st.ui.focusTick + 1 } }));
      get().save();
    },
    reloadFromSave: () => {
      const s = loadGame();
      if (s) {
        resetWorlds();
        setCompany(s);
      }
    },
    importGame: (code) => {
      const s = importSave(code);
      if (!s) {
        get().toast('Kayıt kodu geçersiz', 'danger');
        return false;
      }
      resetWorlds();
      setCompany(s);
      get().save();
      get().toast('Kayıt içe aktarıldı', 'success');
      return true;
    },
  };
});

if (import.meta.env?.DEV && typeof window !== 'undefined') (window as unknown as { __game: typeof useGame }).__game = useGame;

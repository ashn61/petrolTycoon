// Runtime (non-persisted) world: vehicles, pumps, queues. Mutable for performance;
// the renderer reads it every frame. Economic effects go through SimContext.apply.

import { FUELS, HOURLY_TRAFFIC, QUEUE_CAPACITY, SERVICE_CUSTOMERS_PER_HOUR, SERVICE_TIME, VEHICLE_KINDS, WASH_TIME, WASH_TIME_AUTO } from '../config/balance';
import { mods, customersPerHour, fuelEnabled, has, hourOf, marketLevel, pumpCount, pumpFlow, pumpOverheadMinutes, serviceOpen, washOpen } from '../derived';
import {
  availableLiters,
  completeFuelSale,
  completeService,
  completeWash,
  deliverOrder,
  loseCustomer,
  marketVisit,
  serviceDemandMultiplier,
  washDemandMultiplier,
} from '../systems/economy';
import type { FuelType, GameState, RegionId, VehicleKind } from '../types';
import { REGION_MAP } from '../config/regions';
import {
  ENTRANCE_X,
  EXIT_X,
  MAX_PUMPS,
  PARKING_ROW_Z,
  PARKING_X,
  PARKING_Z,
  PUMP_X,
  ROAD,
  SERVICE,
  TANKS,
  WASH,
  WASH_QUEUE,
  parkingSpots,
  pumpLaneZ,
  smoothPath,
  v2,
  type Vec2,
} from './layout';

export interface SimContext {
  get(): GameState;
  apply(fn: (s: GameState) => GameState): void;
}

export type VehicleRole = 'traffic' | 'customer' | 'service' | 'tanker';
export type Phase =
  | 'drive'
  | 'approach'
  | 'queue'
  | 'toPump'
  | 'fueling'
  | 'toParking'
  | 'shopping'
  | 'toWashQueue'
  | 'washQueue'
  | 'toWash'
  | 'washing'
  | 'toService'
  | 'servicing'
  | 'toDock'
  | 'unloading'
  | 'leaving';

export interface Vehicle {
  id: number;
  kind: VehicleKind | 'tanker';
  role: VehicleRole;
  color: string;
  /** 0..1, picks a visual model variant for the vehicle kind (renderer only) */
  variant: number;
  length: number;
  x: number;
  z: number;
  heading: number; // rotation.y; 0 = facing +z
  speed: number;
  maxSpeed: number;
  path: Vec2[];
  pathIndex: number;
  reverse: boolean;
  phase: Phase;
  timer: number;
  timerTotal: number;
  fuel: FuelType;
  wantedLiters: number;
  liters: number;
  wantsMarket: boolean;
  wantsWash: boolean;
  pump: number;
  parking: number;
  bay: number;
  joinedAt: number;
  orderId?: string;
  dead: boolean;
}

export interface PumpRuntime {
  vehicle: number | null;
  fuel: FuelType | null;
  progress: number; // 0..1
  busy: boolean;
}

export interface FloatingText {
  id: number;
  x: number;
  z: number;
  text: string;
  color: string;
  born: number; // world clock (game minutes)
}

// realistic paint mix: lots of white / grey / black, some colours
const CAR_COLORS = [
  '#f1f5f9', '#f1f5f9', '#e2e8f0', '#cbd5e1', '#9ca3af', '#6b7280', '#374151', '#1f2937', '#111827',
  '#b91c1c', '#7f1d1d', '#1d4ed8', '#1e3a8a', '#0ea5e9', '#065f46', '#4d7c0f', '#d6c7a1', '#92400e',
  '#ea580c', '#facc15', '#7c3aed', '#be185d', '#0f766e',
];
const TRACTOR_COLORS = ['#dc2626', '#dc2626', '#15803d', '#15803d', '#1d4ed8', '#ea580c', '#facc15'];
const TRUCK_COLORS = ['#f8fafc', '#f8fafc', '#dc2626', '#2563eb', '#16a34a', '#f59e0b', '#475569', '#0f766e', '#7f1d1d'];
const SUB_STEP = 0.05; // game minutes
const QUEUE_LINE_START = 15.5; // front bumper of the first queued vehicle
const QUEUE_LINE_END = 41; // queue must not reach the road
const QUEUE_GAP = 1.8;
const MAX_VEHICLES = 48;

const dist = (ax: number, az: number, bx: number, bz: number) => Math.hypot(bx - ax, bz - az);

export class World {
  /** Decorative through-traffic is only spawned while the site is being looked at. */
  visible = true;
  constructor(
    readonly stationId: string,
    readonly regionId: RegionId,
  ) {}
  vehicles: Vehicle[] = [];
  pumps: PumpRuntime[] = Array.from({ length: MAX_PUMPS }, () => ({ vehicle: null, fuel: null, progress: 0, busy: false }));
  queue: number[] = []; // vehicle ids, front first (includes approaching)
  parking: (number | null)[] = PARKING_X.map(() => null);
  washBay: number | null = null;
  washQueue: number[] = [];
  serviceBays: (number | null)[] = [null, null];
  dockBusy = false;
  texts: FloatingText[] = [];
  clock = 0; // game minutes, mirror of state time + fraction
  private nextId = 1;
  private listeners = new Set<() => void>();
  version = 0;

  // ---------- subscription for renderer ----------
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getVersion = () => this.version;
  private changed() {
    this.version++;
    this.listeners.forEach((l) => l());
  }

  reset() {
    this.vehicles = [];
    this.pumps.forEach((p) => Object.assign(p, { vehicle: null, fuel: null, progress: 0, busy: false }));
    this.queue = [];
    this.parking = PARKING_X.map(() => null);
    this.washBay = null;
    this.washQueue = [];
    this.serviceBays = [null, null];
    this.dockBusy = false;
    this.texts = [];
    this.changed();
  }

  byId(id: number | null) {
    return id == null ? undefined : this.vehicles.find((v) => v.id === id);
  }

  // ---------- spawning ----------
  private spawn(kind: Vehicle['kind'], role: VehicleRole, start: Vec2, heading: number, path: Vec2[], phase: Phase): Vehicle {
    const cfg = kind === 'tanker' ? null : VEHICLE_KINDS[kind];
    const heavy = kind === 'truck' || kind === 'bus' || kind === 'tanker';
    const v: Vehicle = {
      id: this.nextId++,
      kind,
      role,
      color: kind === 'tanker' ? '#f1f5f9' : kind === 'tractor' ? TRACTOR_COLORS[Math.floor(Math.random() * TRACTOR_COLORS.length)] : heavy ? TRUCK_COLORS[Math.floor(Math.random() * TRUCK_COLORS.length)] : CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)],
      variant: Math.random(),
      length: cfg ? cfg.length : 10,
      x: start.x,
      z: start.z,
      heading,
      speed: 0,
      maxSpeed: kind === 'tractor' ? 5.5 : kind === 'moto' ? 10.5 + Math.random() : heavy ? 7 : 9 + Math.random() * 1.5,
      path,
      pathIndex: 0,
      reverse: false,
      phase,
      timer: 0,
      timerTotal: 0,
      fuel: 'benzin',
      wantedLiters: 0,
      liters: 0,
      wantsMarket: false,
      wantsWash: false,
      pump: -1,
      parking: -1,
      bay: -1,
      joinedAt: 0,
      dead: false,
    };
    this.vehicles.push(v);
    this.changed();
    return v;
  }

  private pickKind(s: GameState): VehicleKind {
    const heavyMul = (has(s, 'truck_park') ? 1.6 : 1) * mods(s).heavy;
    const mix = REGION_MAP[this.regionId]?.vehicles;
    const entries = Object.values(VEHICLE_KINDS).map((k) => [k.kind, (mix?.[k.kind] ?? k.weight) * (k.kind === 'truck' || k.kind === 'bus' ? heavyMul : 1)] as const);
    const total = entries.reduce((a, [, w]) => a + w, 0);
    let r = Math.random() * total;
    for (const [k, w] of entries) if ((r -= w) <= 0) return k;
    return 'car';
  }

  private pickFuel(kind: VehicleKind): FuelType {
    const mix = VEHICLE_KINDS[kind].fuelMix;
    let r = Math.random();
    for (const f of Object.keys(mix) as FuelType[]) if ((r -= mix[f]) <= 0) return f;
    return 'benzin';
  }

  private spawnTraffic(dir: 1 | -1, kind: VehicleKind) {
    // tractors keep to the shoulder so faster traffic can pass them
    const shoulder = kind === 'tractor' ? 2.1 : 0;
    const z = dir === 1 ? ROAD.eastLaneZ - shoulder : ROAD.westLaneZ + shoulder;
    const x0 = dir === 1 ? ROAD.minX : ROAD.maxX;
    this.spawn(kind, 'traffic', v2(x0, z), dir === 1 ? Math.PI / 2 : -Math.PI / 2, [v2(-x0, z)], 'drive');
  }

  private spawnCustomer(ctx: SimContext) {
    const s = ctx.get();
    const kind = this.pickKind(s);
    const fuel = this.pickFuel(kind);
    const cfg = VEHICLE_KINDS[kind];
    if (!fuelEnabled(s, fuel)) {
      ctx.apply((st) => loseCustomer(st, `${FUELS[fuel].name} satışı yok`, true));
      if (Math.random() < 0.5) this.spawnTraffic(1, kind); // the lost customer drives past
      return;
    }
    if (s.fuels[fuel].stock < 15) {
      ctx.apply((st) => loseCustomer(st, `${FUELS[fuel].name} stoğu bitti`));
      if (Math.random() < 0.5) this.spawnTraffic(1, kind); // the lost customer drives past
      return;
    }
    if (this.queue.length >= QUEUE_CAPACITY || this.queueEnd() + cfg.length > QUEUE_LINE_END) {
      ctx.apply((st) => loseCustomer(st, 'Kuyruk çok uzun'));
      if (Math.random() < 0.5) this.spawnTraffic(1, kind); // the lost customer drives past
      return;
    }
    const target = v2(ENTRANCE_X, this.queueEnd() + cfg.length / 2);
    const path = smoothPath([v2(ROAD.minX, ROAD.eastLaneZ), v2(ENTRANCE_X - 4, ROAD.eastLaneZ), v2(ENTRANCE_X, ROAD.eastLaneZ - 5), target], 5);
    path.shift();
    const v = this.spawn(kind, 'customer', v2(ROAD.minX, ROAD.eastLaneZ), Math.PI / 2, path, 'approach');
    v.fuel = fuel;
    v.wantedLiters = Math.round(cfg.litersMin + Math.random() * (cfg.litersMax - cfg.litersMin));
    v.wantsMarket = Math.random() < cfg.marketChance;
    v.wantsWash = Math.random() < cfg.washChance * washDemandMultiplier(s);
    v.joinedAt = this.clock;
    this.queue.push(v.id);
  }

  private spawnServiceCustomer(ctx: SimContext) {
    const bay = this.serviceBays.findIndex((b) => b === null);
    if (bay < 0) {
      ctx.apply((st) => loseCustomer(st, 'Servis dolu', true));
      return;
    }
    const b = SERVICE.bays[bay];
    const kind: VehicleKind = Math.random() < 0.7 ? 'car' : Math.random() < 0.6 ? 'suv' : 'van';
    const path = smoothPath([v2(ROAD.minX, ROAD.eastLaneZ), v2(b.x - 5, ROAD.eastLaneZ), v2(b.x, ROAD.eastLaneZ - 6), v2(b.x, 14), b], 5);
    path.shift();
    const v = this.spawn(kind, 'service', v2(ROAD.minX, ROAD.eastLaneZ), Math.PI / 2, path, 'toService');
    v.bay = bay;
    this.serviceBays[bay] = v.id;
  }

  private spawnTanker(orderId: string) {
    const d = TANKS.dock;
    const path = smoothPath([v2(ROAD.minX, ROAD.eastLaneZ), v2(d.x - 6, ROAD.eastLaneZ), v2(d.x, ROAD.eastLaneZ - 6), d], 6);
    path.shift();
    const v = this.spawn('tanker', 'tanker', v2(ROAD.minX, ROAD.eastLaneZ), Math.PI / 2, path, 'toDock');
    v.orderId = orderId;
    v.maxSpeed = 7;
    this.dockBusy = true;
  }

  // ---------- route helpers ----------
  private setPath(v: Vehicle, pts: Vec2[], phase: Phase, reverse = false, radius = 4) {
    const path = smoothPath([v2(v.x, v.z), ...pts], radius);
    path.shift();
    v.path = path;
    v.pathIndex = 0;
    v.phase = phase;
    v.reverse = reverse;
  }

  private exitVia(v: Vehicle, from: Vec2[]) {
    this.setPath(v, [...from, v2(EXIT_X, ROAD.eastLaneZ - 7), v2(EXIT_X + 6, ROAD.eastLaneZ), v2(ROAD.maxX + 10, ROAD.eastLaneZ)], 'leaving');
  }

  private float(x: number, z: number, text: string, color: string) {
    this.texts.push({ id: this.nextId++, x, z, text, color, born: this.clock });
    if (this.texts.length > 10) this.texts.shift();
  }

  // ---------- arrival handlers ----------
  private onArrive(v: Vehicle, ctx: SimContext) {
    const s = ctx.get();
    switch (v.phase) {
      case 'drive':
      case 'leaving':
        v.dead = true;
        break;
      case 'approach':
        v.phase = 'queue';
        break;
      case 'toPump': {
        const free = Math.floor(s.fuels[v.fuel].stock - this.reservedLiters(v.fuel, v.id));
        const liters = Math.min(availableLiters(s, v.fuel, v.wantedLiters), free);
        if (liters <= 0) {
          ctx.apply((st) => loseCustomer(st, `${FUELS[v.fuel].name} stoğu bitti`));
          this.freePump(v);
          this.exitFromPump(v, s, false);
          break;
        }
        v.liters = liters;
        v.phase = 'fueling';
        v.timerTotal = v.timer = liters / pumpFlow(s) + pumpOverheadMinutes(s);
        const p = this.pumps[v.pump];
        p.busy = true;
        p.fuel = v.fuel;
        p.progress = 0;
        break;
      }
      case 'toParking':
        v.phase = 'shopping';
        v.timerTotal = v.timer = (v.kind === 'bus' ? 10 : 4) + Math.random() * 5;
        break;
      case 'toWashQueue':
        v.phase = 'washQueue';
        break;
      case 'toWash':
        v.phase = 'washing';
        v.timerTotal = v.timer = has(s, 'car_wash_auto') ? WASH_TIME_AUTO : WASH_TIME;
        break;
      case 'toService':
        v.phase = 'servicing';
        v.timerTotal = v.timer = SERVICE_TIME * (0.7 + Math.random() * 0.6);
        break;
      case 'toDock':
        v.phase = 'unloading';
        v.timerTotal = v.timer = 18;
        break;
      default:
        break;
    }
  }

  private reservedLiters(fuel: FuelType, exceptId: number) {
    // liters already promised to vehicles currently fueling
    let r = 0;
    for (const o of this.vehicles) if (o.id !== exceptId && o.phase === 'fueling' && o.fuel === fuel) r += o.liters;
    return r;
  }

  private freePump(v: Vehicle) {
    if (v.pump >= 0) {
      const p = this.pumps[v.pump];
      Object.assign(p, { vehicle: null, fuel: null, progress: 0, busy: false });
      v.pump = -1;
    }
  }

  private exitFromPump(v: Vehicle, s: GameState, allowExtras: boolean) {
    const laneZ = v.z;
    const out = [v2(14, laneZ), v2(20, laneZ)];
    if (allowExtras && v.wantsWash && washOpen(s) && this.washQueue.length < WASH_QUEUE.length) {
      if (this.washBay === null && this.washQueue.length === 0) {
        this.washBay = v.id;
        this.setPath(v, [...out, v2(20, WASH.laneZ), v2(WASH.bayX, WASH.laneZ)], 'toWash');
      } else {
        const slot = this.washQueue.length;
        this.washQueue.push(v.id);
        this.setPath(v, [...out, v2(20, Math.min(laneZ, WASH.laneZ - 6)), WASH_QUEUE[slot]], 'toWashQueue');
      }
      return;
    }
    if (allowExtras && v.wantsMarket && v.kind !== 'truck' && v.kind !== 'bus') {
      const spots = parkingSpots(marketLevel(s));
      const idx = this.parking.findIndex((p, i) => p === null && i < spots);
      if (idx >= 0) {
        this.parking[idx] = v.id;
        v.parking = idx;
        const px = PARKING_X[idx];
        this.setPath(v, [...out, v2(20, PARKING_ROW_Z), v2(px, PARKING_ROW_Z), v2(px, PARKING_Z)], 'toParking', false, 3);
        return;
      }
    }
    this.exitVia(v, [...out, v2(EXIT_X - 6, PARKING_ROW_Z)]);
  }

  // ---------- main step ----------
  step(dtTotal: number, ctx: SimContext) {
    let remaining = dtTotal;
    while (remaining > 1e-6) {
      const dt = Math.min(SUB_STEP, remaining);
      remaining -= dt;
      this.clock += dt;
      this.spawnLogic(dt, ctx);
      this.updateVehicles(dt, ctx);
    }
    // remove dead vehicles
    if (this.vehicles.some((v) => v.dead)) {
      this.vehicles = this.vehicles.filter((v) => !v.dead);
      this.changed();
    }
    // expire floating texts (3 game minutes)
    if (this.texts.length && this.clock - this.texts[0].born > 3) this.texts = this.texts.filter((t) => this.clock - t.born <= 3);
  }

  private spawnLogic(dt: number, ctx: SimContext) {
    const s = ctx.get();
    const hourly = HOURLY_TRAFFIC[hourOf(this.clock)];
    // customers
    if (Math.random() < (customersPerHour(s) / 60) * dt) this.spawnCustomer(ctx);
    // decorative traffic both directions
    if (this.visible && this.vehicles.length < MAX_VEHICLES) {
      const rate = (10 + 26 * hourly) * 0.8; // per game hour per lane (-20% density)
      if (Math.random() < (rate / 60) * dt) this.spawnTraffic(1, this.pickKind(s));
      if (Math.random() < (rate / 60) * dt) this.spawnTraffic(-1, this.pickKind(s));
    }
    // service customers
    if (serviceOpen(s) && Math.random() < ((SERVICE_CUSTOMERS_PER_HOUR * hourly * serviceDemandMultiplier(s)) / 60) * dt)
      this.spawnServiceCustomer(ctx);
    // fuel deliveries
    if (!this.dockBusy) {
      const due = s.orders.find((o) => !o.dispatched && o.arrivalTime - 3 <= s.time);
      if (due) {
        ctx.apply((st) => ({ ...st, orders: st.orders.map((o) => (o.id === due.id ? { ...o, dispatched: true } : o)) }));
        this.spawnTanker(due.id);
      }
    }
    // pump assignment for queue front
    this.dispatchQueue(ctx);
    this.dispatchWashQueue();
  }

  /** z of the rear bumper of the last queued vehicle (queue grows towards the road). */
  private queueEnd(upTo = this.queue.length) {
    let z = QUEUE_LINE_START;
    for (let i = 0; i < upTo && i < this.queue.length; i++) z += (this.byId(this.queue[i])?.length ?? 4.4) + QUEUE_GAP;
    return z;
  }
  /** Queue position of the i-th queued vehicle, spaced by real vehicle lengths. */
  private slotPos(i: number) {
    const v = this.byId(this.queue[i]);
    return v2(ENTRANCE_X, this.queueEnd(i) + (v?.length ?? 4.4) / 2);
  }

  /** Distance of a queued/approaching vehicle from the queue front (smaller = closer). */
  private queueRank(v: Vehicle) {
    if (Math.abs(v.x - ENTRANCE_X) < 1.2 && v.z < ROAD.eastLaneZ - 3) return v.z - QUEUE_LINE_START;
    return 100 + Math.hypot(v.x - ENTRANCE_X, v.z - ROAD.eastLaneZ) ;
  }

  /** Keep logical queue order equal to physical order (vehicles may overtake in turns). */
  private reorderQueue() {
    if (this.queue.length < 2) return;
    const vs = this.queue.map((id) => this.byId(id)).filter((v): v is Vehicle => !!v);
    const sorted = [...vs].sort((a, b) => this.queueRank(a) - this.queueRank(b));
    if (sorted.every((v, i) => v.id === this.queue[i])) return;
    this.queue = sorted.map((v) => v.id);
    sorted.forEach((v, i) => {
      const slot = this.slotPos(i);
      if (v.phase === 'queue') {
        if (Math.abs(v.z - slot.z) > 0.5) this.setPath(v, [slot], 'approach');
      } else if (v.phase === 'approach') v.path[v.path.length - 1] = slot;
    });
  }

  private dispatchQueue(ctx: SimContext) {
    this.reorderQueue();
    const frontId = this.queue[0];
    const front = this.byId(frontId ?? null);
    if (!front || front.phase !== 'queue') return;
    const s = ctx.get();
    const n = pumpCount(s);
    // prefer pumps closest to the entrance (lower index) — they free up the lane quicker
    let pump = -1;
    for (let i = 0; i < n; i++) if (this.pumps[i].vehicle === null) { pump = i; break; }
    if (pump < 0) return;
    this.queue.shift();
    this.pumps[pump].vehicle = front.id;
    front.pump = pump;
    const laneZ = pumpLaneZ(pump);
    const stopX = PUMP_X - (front.length > 6 ? 1.5 : 0.6);
    this.setPath(front, [v2(ENTRANCE_X, laneZ), v2(-14, laneZ), v2(stopX, laneZ)], 'toPump', false, 5);
    // waiting time measured until pump assignment
    front.joinedAt = this.clock - front.joinedAt; // store wait duration
    // move the rest of the queue up
    this.queue.forEach((id, i) => {
      const v = this.byId(id);
      if (!v) return;
      const slot = this.slotPos(i);
      if (v.phase === 'queue') this.setPath(v, [slot], 'approach');
      else if (v.phase === 'approach') v.path[v.path.length - 1] = slot; // retarget approach end
    });
  }

  private dispatchWashQueue() {
    if (this.washBay !== null || !this.washQueue.length) return;
    const v = this.byId(this.washQueue[0]);
    if (!v || v.phase !== 'washQueue') return;
    this.washQueue.shift();
    this.washBay = v.id;
    this.setPath(v, [v2(WASH.bayX, WASH.laneZ)], 'toWash');
    this.washQueue.forEach((id, i) => {
      const o = this.byId(id);
      if (o && o.phase === 'washQueue') this.setPath(o, [WASH_QUEUE[i]], 'toWashQueue');
    });
  }

  private updateVehicles(dt: number, ctx: SimContext) {
    for (const v of this.vehicles) {
      if (v.dead) continue;
      if (v.timer > 0) {
        v.timer -= dt;
        v.speed = 0;
        if (v.phase === 'fueling' && v.pump >= 0) this.pumps[v.pump].progress = 1 - Math.max(0, v.timer) / v.timerTotal;
        if (v.timer <= 0) this.onTimer(v, ctx);
        continue;
      }
      if (v.pathIndex >= v.path.length) continue; // waiting (queue etc.)
      this.move(v, dt, ctx);
    }
  }

  private onTimer(v: Vehicle, ctx: SimContext) {
    v.timer = 0;
    switch (v.phase) {
      case 'fueling': {
        const wait = v.joinedAt;
        let amount = 0;
        ctx.apply((st) => {
          const r = completeFuelSale(st, v.fuel, v.liters, wait, v.kind as VehicleKind);
          amount = r.amount;
          return r.state;
        });
        this.float(v.x, v.z, `+${Math.round(amount).toLocaleString('tr-TR')} ₺`, FUELS[v.fuel].color);
        this.freePump(v);
        const s = ctx.get();
        // heavy vehicles can't park: driver/passengers shop while at the pump
        if (v.wantsMarket && (v.kind === 'truck' || v.kind === 'bus')) {
          let total = 0;
          ctx.apply((st) => {
            const r = marketVisit(st, v.kind as VehicleKind);
            total = r.total;
            return r.state;
          });
          if (total > 0) this.float(36, -6, `🛒 +${Math.round(total).toLocaleString('tr-TR')} ₺`, '#a78bfa');
        }
        this.exitFromPump(v, s, true);
        break;
      }
      case 'shopping': {
        let total = 0;
        ctx.apply((st) => {
          const r = marketVisit(st, v.kind as VehicleKind);
          total = r.total;
          return r.state;
        });
        if (total > 0) this.float(v.x, v.z - 3, `🛒 +${Math.round(total).toLocaleString('tr-TR')} ₺`, '#a78bfa');
        if (v.parking >= 0) this.parking[v.parking] = null;
        v.parking = -1;
        // reverse out of the spot, then exit
        v.path = [v2(v.x, PARKING_ROW_Z)];
        v.pathIndex = 0;
        v.reverse = true;
        v.phase = 'leaving';
        v.wantsMarket = false;
        (v as Vehicle & { afterReverse?: string }).afterReverse = 'exitParking';
        break;
      }
      case 'washing': {
        ctx.apply((st) => completeWash(st));
        const s = ctx.get();
        this.float(v.x, v.z, `🫧 +${s.washPrice} ₺`, '#38bdf8');
        this.washBay = null;
        this.setPath(v, [v2(WASH.maxX + 6, WASH.laneZ), v2(EXIT_X, WASH.laneZ), v2(EXIT_X, ROAD.eastLaneZ - 7), v2(EXIT_X + 6, ROAD.eastLaneZ), v2(ROAD.maxX + 10, ROAD.eastLaneZ)], 'leaving');
        break;
      }
      case 'servicing': {
        ctx.apply((st) => completeService(st));
        const s = ctx.get();
        this.float(v.x, v.z, `🔧 +${s.servicePrice} ₺`, '#fb923c');
        if (v.bay >= 0) this.serviceBays[v.bay] = null;
        v.bay = -1;
        v.path = [v2(v.x, 15)];
        v.pathIndex = 0;
        v.reverse = true;
        v.phase = 'leaving';
        (v as Vehicle & { afterReverse?: string }).afterReverse = 'exitService';
        break;
      }
      case 'unloading': {
        if (v.orderId) {
          const id = v.orderId;
          ctx.apply((st) => deliverOrder(st, id));
        }
        v.path = [v2(v.x, 38)];
        v.pathIndex = 0;
        v.reverse = true;
        v.phase = 'leaving';
        (v as Vehicle & { afterReverse?: string }).afterReverse = 'exitDock';
        break;
      }
      default:
        break;
    }
  }

  private afterReverse(v: Vehicle) {
    const tag = (v as Vehicle & { afterReverse?: string }).afterReverse;
    (v as Vehicle & { afterReverse?: string }).afterReverse = undefined;
    v.reverse = false;
    if (tag === 'exitParking') {
      this.exitVia(v, [v2(EXIT_X - 6, PARKING_ROW_Z)]);
      return true;
    }
    if (tag === 'exitService') {
      this.setPath(v, [v2(v.x + 4, 22), v2(v.x + 4, ROAD.eastLaneZ - 6), v2(v.x + 10, ROAD.eastLaneZ), v2(ROAD.maxX + 10, ROAD.eastLaneZ)], 'leaving', false, 5);
      return true;
    }
    if (tag === 'exitDock') {
      this.dockBusy = false;
      this.setPath(v, [v2(v.x + 6, ROAD.eastLaneZ), v2(ROAD.maxX + 10, ROAD.eastLaneZ)], 'leaving', false, 6);
      return true;
    }
    return false;
  }

  /**
   * Speed limit imposed by the vehicle ahead (car following): 0 when too close,
   * the leader's speed plus a margin when following at a distance, Infinity when free.
   */
  private followLimit(v: Vehicle, dirX: number, dirZ: number): number {
    let limit = Infinity;
    for (const o of this.vehicles) {
      if (o === v || o.dead) continue;
      const rx = o.x - v.x;
      const rz = o.z - v.z;
      const ahead = rx * dirX + rz * dirZ;
      const gap = (v.length + o.length) / 2 + 1.6;
      if (ahead <= 0.1 || ahead > gap + 10) continue;
      const lateral = Math.abs(rx * dirZ - rz * dirX);
      if (lateral > 1.8) continue;
      const odx = Math.sin(o.heading) * (o.reverse ? -1 : 1);
      const odz = Math.cos(o.heading) * (o.reverse ? -1 : 1);
      if (odx * dirX + odz * dirZ < 0.55) continue;
      // mutual block between two stopped vehicles (e.g. merging at the exit): the older one goes first
      if (o.id > v.id && o.speed < 0.05 && v.speed < 0.05) {
        const back = -rx * odx - rz * odz; // how far v is in front of o
        const lat2 = Math.abs(-rx * odz + rz * odx);
        if (back > 0.1 && back <= gap && lat2 <= 1.8) continue;
        if (ahead < 1) continue;
      }
      if (ahead <= gap) return 0;
      limit = Math.min(limit, o.speed + (ahead - gap) * 0.9);
    }
    return limit;
  }

  private move(v: Vehicle, dt: number, ctx: SimContext) {
    const target = v.path[v.pathIndex];
    const dx = target.x - v.x;
    const dz = target.z - v.z;
    const d = Math.hypot(dx, dz);
    const dirX = d > 0 ? dx / d : 0;
    const dirZ = d > 0 ? dz / d : 0;

    // braking near the final waypoint
    let remainingPath = d;
    for (let i = v.pathIndex + 1; i < v.path.length && remainingPath < 12; i++)
      remainingPath += dist(v.path[i - 1].x, v.path[i - 1].z, v.path[i].x, v.path[i].z);
    const endsHere = v.phase !== 'drive' && v.phase !== 'leaving';
    let desired = v.reverse ? 3.5 : v.maxSpeed;
    if (endsHere || v.reverse) desired = Math.min(desired, 1.5 + remainingPath * 0.9);
    desired = Math.min(desired, this.followLimit(v, dirX, dirZ));
    const accel = desired > v.speed ? 10 : 30;
    v.speed += Math.sign(desired - v.speed) * Math.min(Math.abs(desired - v.speed), accel * dt);

    const stepLen = v.speed * dt;
    if (stepLen >= d) {
      v.x = target.x;
      v.z = target.z;
      v.pathIndex++;
      if (v.pathIndex >= v.path.length) {
        v.speed = 0;
        if (v.reverse && this.afterReverse(v)) return;
        this.onArrive(v, ctx);
      }
    } else if (stepLen > 0) {
      v.x += dirX * stepLen;
      v.z += dirZ * stepLen;
    }
    // heading follows motion direction (smoothly)
    if (d > 0.05 && stepLen > 0) {
      let want = Math.atan2(dirX, dirZ);
      if (v.reverse) want += Math.PI;
      let diff = want - v.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      v.heading += diff * Math.min(1, dt * 14);
    }
  }
}

// ---------- registry: one world per station ----------
const registry = new Map<string, World>();

export function worldFor(stationId: string, regionId: RegionId): World {
  let w = registry.get(stationId);
  if (!w) {
    w = new World(stationId, regionId);
    registry.set(stationId, w);
  }
  return w;
}
export const getWorld = (stationId: string) => registry.get(stationId);
export const allWorlds = () => [...registry.values()];
export function resetWorlds() {
  registry.forEach((w) => w.reset());
  registry.clear();
}
if (import.meta.env?.DEV && typeof window !== 'undefined') (window as unknown as { __worlds: typeof registry }).__worlds = registry;

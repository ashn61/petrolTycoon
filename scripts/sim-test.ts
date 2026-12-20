// Headless simulation test: runs the real world + economy for N game days without rendering.
// Usage: npm test  (or: npx tsx scripts/sim-test.ts 5)

import { standings } from '../src/game/systems/rivals';
import { DEFAULT_DISTRICT, DISTRICTS, defaultOwners, districtLabel, districtLayout, slotId } from '../src/game/world/turkey';
import { districtRegions, regionOf } from '../src/game/config/regions';
import { ownersOf } from '../src/game/config/rivals';
import { startPlot } from '../src/game/initialState';
import { createInitialCompany } from '../src/game/initialState';
import { applyTo, view } from '../src/game/lens';
import { buyStation } from '../src/game/systems/stations';
import { advanceClock } from '../src/game/systems/time';
import { World } from '../src/game/world/world';
import { buyUpgrade, orderFuel, restockMarket } from '../src/game/systems/economy';
import { hireCandidate } from '../src/game/systems/staff';
import { sumRecord } from '../src/game/derived';
import { MARKET_ITEM_IDS } from '../src/game/config/balance';
import type { CompanyState, GameState } from '../src/game/types';

const DAYS = Number(process.argv[2] ?? 4);
// usage: sim-test.ts [days] [district name] - default: Çankaya (Ankara), every plot taken
const wanted = process.argv[3] ?? 'Çankaya';
const home = DISTRICTS.find((d) => d.name === wanted)?.id ?? DEFAULT_DISTRICT;

// every district must produce a valid world and a start station
let worldFailures = 0;
for (const d of DISTRICTS) {
  const L = districtLayout(d.id);
  const regs = districtRegions(d.id);
  const start = startPlot(d.id);
  const ok = L.cells.length === 20 && regs.every((r) => r.cost > 0 && Number.isFinite(r.traffic)) && start.index >= 0 && start.index < 20 && (!!L.lake === L.cells.some((c) => c.theme === 'lake'));
  if (!ok) {
    worldFailures++;
    console.error('  ✗ geçersiz ilçe', districtLabel(d.id));
  }
}
const full = DISTRICTS.filter((d) => defaultOwners(d.id).every((o) => o)).length;
console.log(`973 ilçe kontrol edildi: ${full} ilçede boş arsa yok (başlangıç istasyonu devirle veriliyor)`);

let company: CompanyState = createInitialCompany('Test', home);
console.log(`Başlangıç: ${districtLabel(home)} — ${regionOf(company.stations[0].regionId).name}; ${company.notifications[0]?.text}`);
const START_ID = company.activeStation;
// second station (money injected so the purchase succeeds): a free plot here, otherwise in a small district
company = { ...company, money: company.money + 800_000, xp: 5000 };
{
  const freeHere = districtRegions(home).find((g) => !ownersOf(company, home)[g.index] && !company.stations.some((s) => s.regionId === g.id));
  const small = DISTRICTS.find((d) => d.pop < 20_000 && d.id !== home)!.id;
  const target = freeHere?.id ?? slotId(small, defaultOwners(small).findIndex((o) => !o));
  const r = buyStation(company, target);
  if (!r.ok) throw new Error(r.error);
  company = { ...r.state, activeStation: START_ID };
  console.log(`İkinci istasyon: ${districtLabel(regionOf(target).district)} — ${regionOf(target).name}`);
}
const IDS = company.stations.map((s) => s.stationId);
const worlds = new Map(company.stations.map((s) => [s.stationId, new World(s.stationId, s.regionId)]));
for (const w of worlds.values()) w.clock = company.time;
const ctxFor = (id: string) => ({ get: () => view(company, id), apply: (fn: (s: GameState) => GameState) => (company = applyTo(company, id, fn)) });
const ctxs = new Map(IDS.map((id) => [id, ctxFor(id)]));
/** active-station view (merkez) used by the player-like actions below */
let state: GameState = view(company);
const act = (r: { ok: boolean; state?: GameState }, id = START_ID) => {
  if (r.ok && r.state) company = applyTo(company, id, () => r.state!);
};

let failures = 0;
const check = (cond: boolean, msg: string) => {
  if (!cond) {
    failures++;
    console.error('  ✗', msg);
  }
};

// hire a cashier + attendant, buy an upgrade mid-run, like a player would
for (const role of ['kasiyer', 'pompaci'] as const) {
  const c = state.candidates.find((x) => x.role === role)!;
  act(hireCandidate(view(company), c.id));
}

const FRAME = 8 / 60; // 8x speed at 60 fps, in game minutes
const end = company.time + DAYS * 1440;
let stuckMax = 0;
const stuckFor = new Map<number, number>();
let frames = 0;
while (company.time < end) {
  for (const [id, w] of worlds) w.step(FRAME, ctxs.get(id)!);
  const res = advanceClock(company, FRAME);
  company = res.state;
  for (const w of worlds.values()) w.clock = company.time;
  state = view(company);
  frames++;

  // keep tanks & market stocked, like an attentive player
  if (frames % 600 === 0) {
    for (const id of IDS) {
      const v = view(company, id);
      for (const f of ['benzin', 'motorin'] as const) {
        if (v.fuels[f].stock < 3000 && !v.orders.some((o) => o.fuel === f)) act(orderFuel(view(company, id), f, 5000, 'marmara'), id);
      }
      if (Math.random() < 0.2) act(restockMarket(view(company, id), MARKET_ITEM_IDS), id);
    }
    if (!view(company).upgrades.pump_island_2 && company.money > 200_000) act(buyUpgrade(view(company), 'pump_island_2'));
    state = view(company);
  }
  // deadlock detector: a moving-phase vehicle standing still for > 120 game minutes (queues at peak can legitimately wait ~1h)
  for (const v of [...worlds.values()].flatMap((w) => w.vehicles)) {
    const moving = v.timer <= 0 && v.pathIndex < v.path.length;
    if (moving && v.speed < 0.05) {
      const t = (stuckFor.get(v.id) ?? 0) + FRAME;
      stuckFor.set(v.id, t);
      stuckMax = Math.max(stuckMax, t);
    } else stuckFor.delete(v.id);
  }
  for (const r of res.dayReports) {
    const l = r.report;
    const inc = sumRecord(l.income);
    const exp = sumRecord(l.expense);
    console.log(
      `Gün ${l.day}: müşteri ${l.customers} (kaçan ${l.lostCustomers}), yakıt ${Math.round(sumRecord(l.litersSold))} L, ` +
        `ciro ${Math.round(inc).toLocaleString('tr-TR')} ₺, gider ${Math.round(exp).toLocaleString('tr-TR')} ₺, ` +
        `market ${Math.round(l.income.market)} ₺, memnuniyet %${l.satisfactionCount ? Math.round(l.satisfactionSum / l.satisfactionCount) : 0}, kasa ${Math.round(state.money).toLocaleString('tr-TR')} ₺`,
    );
    check(l.customers > 20, `Gün ${l.day}: çok az müşteri (${l.customers})`);
  }
}

const vehicles = [...worlds.values()].reduce((a, w) => a + w.vehicles.length, 0);
for (const st of company.stations) console.log(`  ${st.stationName} (${st.regionId}): bugün ${st.dayCustomers} müşteri`);
console.log('\nRekabet tablosu:');
for (const r of standings(company)) console.log(`  ${r.player ? '★' : ' '} ${r.name}: ${r.stations} istasyon, dün ciro ${Math.round(r.dayRevenue).toLocaleString('tr-TR')} ₺, değer ${Math.round(r.value).toLocaleString('tr-TR')} ₺, pay %${Math.round(r.share * 100)}`);
for (const n of company.rivalNews.slice(-8)) console.log(`  [Gün ${n.day}] ${n.text}`);
console.log(`\nAraç sayısı: ${vehicles}, en uzun takılma: ${stuckMax.toFixed(1)} oyun dk, görev indeksi: ${state.quests.index}, seviye XP: ${state.xp}`);
if (stuckMax >= 120) {
  for (const [id, w] of worlds) {
    for (const v of w.vehicles) {
      const t = stuckFor.get(v.id) ?? 0;
      if (t < 120) continue;
      console.error(`  takılan: ${id} #${v.id} ${v.kind}/${v.role} faz=${v.phase} poz=(${v.x.toFixed(1)},${v.z.toFixed(1)}) yön=${v.heading.toFixed(2)} hedef=${JSON.stringify(v.path[v.pathIndex])} geri=${!!v.reverse}`);
      for (const o of w.vehicles) {
        if (o === v || Math.hypot(o.x - v.x, o.z - v.z) > 14) continue;
        console.error(`     yakın: #${o.id} ${o.kind}/${o.role} faz=${o.phase} poz=(${o.x.toFixed(1)},${o.z.toFixed(1)}) yön=${o.heading.toFixed(2)} hız=${o.speed.toFixed(2)} geri=${!!o.reverse}`);
      }
    }
  }
}
check(worldFailures === 0, `${worldFailures} ilçe geçersiz`);
check(stuckMax < 120, `Araç kilitlenmesi tespit edildi (${stuckMax.toFixed(1)} dk)`);
check(Number.isFinite(state.money), 'Para NaN/Infinity oldu');
check(state.stats.totalCustomers > 0, 'Hiç müşteri yok');
check(state.quests.index >= 2, 'İlk görevler tamamlanmadı');
check(vehicles < 120, 'Araç sızıntısı');
for (const st of company.stations) for (const f of ['benzin', 'motorin', 'lpg'] as const) check(st.fuels[f].stock >= 0, `${st.stationId} ${f} stoğu negatif`);
check(company.stations.every((st) => !('stats' in st)), 'İstasyon durumu global alan sızdırdı');

if (failures) {
  console.error(`\n${failures} kontrol başarısız`);
  process.exit(1);
}
console.log('\n✓ Tüm simülasyon kontrolleri geçti');

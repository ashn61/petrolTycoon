import { HIRING_FEE_DAYS, STAFF_ROLES_CONFIG } from '../config/balance';
import { mods, clamp, dayOf, marketWage } from '../derived';
import type { Candidate, GameState, StaffRole } from '../types';
import { STAFF_ROLES } from '../types';
import { addExpense, notify, uid, type ActionResult } from './common';

const FIRST = ['Ahmet', 'Mehmet', 'Ayşe', 'Fatma', 'Emre', 'Elif', 'Can', 'Zeynep', 'Murat', 'Selin', 'Burak', 'Esra', 'Hakan', 'Derya', 'Kerem', 'Merve', 'Oğuz', 'Gizem', 'Serkan', 'Ebru', 'Tolga', 'Deniz', 'Cem', 'Nur', 'Okan', 'Sevgi', 'Yusuf', 'Hande'];
const LAST = ['Yılmaz', 'Kaya', 'Demir', 'Şahin', 'Çelik', 'Yıldız', 'Aydın', 'Öztürk', 'Arslan', 'Doğan', 'Kılıç', 'Aslan', 'Çetin', 'Koç', 'Kurt', 'Özdemir', 'Polat', 'Erdem', 'Güneş', 'Aksoy'];

const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

export function generateCandidates(day: number): Candidate[] {
  const list: Candidate[] = [];
  for (const role of STAFF_ROLES) {
    const n = role === 'yonetici' ? 1 : 2;
    for (let i = 0; i < n; i++) {
      const skill = +(0.5 + Math.random() * 0.5).toFixed(2);
      list.push({
        id: uid(),
        name: `${pick(FIRST)} ${pick(LAST)}`,
        role,
        skill,
        askingSalary: Math.round(marketWage(role, skill) * (0.9 + Math.random() * 0.2) / 10) * 10,
      });
    }
  }
  void day;
  return list;
}

export function hireCandidate(s: GameState, candidateId: string): ActionResult {
  const c = s.candidates.find((x) => x.id === candidateId);
  if (!c) return { ok: false, error: 'Aday bulunamadı' };
  const fee = c.askingSalary * HIRING_FEE_DAYS;
  if (s.money < fee) return { ok: false, error: 'İşe alım ücreti için bakiye yetersiz' };
  let next: GameState = {
    ...s,
    staff: [
      ...s.staff,
      { id: c.id, name: c.name, role: c.role, skill: c.skill, salary: c.askingSalary, morale: 75, hiredDay: dayOf(s.time) },
    ],
    candidates: s.candidates.filter((x) => x.id !== candidateId),
    stats: { ...s.stats, hires: s.stats.hires + 1 },
  };
  next = addExpense(next, 'hiring', fee);
  next = notify(next, `${c.name} (${STAFF_ROLES_CONFIG[c.role].name}) işe alındı`, 'success');
  return { ok: true, state: next };
}

export function fireStaff(s: GameState, staffId: string): ActionResult {
  const m = s.staff.find((x) => x.id === staffId);
  if (!m) return { ok: false, error: 'Personel bulunamadı' };
  // severance: half a day's salary; other staff morale drops a little
  let next: GameState = {
    ...s,
    staff: s.staff.filter((x) => x.id !== staffId).map((x) => ({ ...x, morale: clamp(x.morale - 3, 0, 100) })),
  };
  next = addExpense(next, 'salaries', Math.round(m.salary * 0.5));
  next = notify(next, `${m.name} işten çıkarıldı`, 'warning');
  return { ok: true, state: next };
}

export function setSalary(s: GameState, staffId: string, salary: number): ActionResult {
  const m = s.staff.find((x) => x.id === staffId);
  if (!m) return { ok: false, error: 'Personel bulunamadı' };
  const base = STAFF_ROLES_CONFIG[m.role].baseSalary;
  const value = Math.round(clamp(salary, base * 0.5, base * 2.5) / 10) * 10;
  return { ok: true, state: { ...s, staff: s.staff.map((x) => (x.id === staffId ? { ...x, salary: value } : x)) } };
}

/** Morale drifts towards a target determined by salary fairness and workload. */
export function updateMoraleHourly(s: GameState, busyFactor: number): GameState {
  const hasManager = s.staff.some((m) => m.role === 'yonetici');
  const staff = s.staff.map((m) => {
    const fair = marketWage(m.role, m.skill);
    const ratio = m.salary / fair;
    let target = 70 + (ratio - 1) * 120 - busyFactor * 10 + (hasManager ? 8 : 0) + mods(s).morale;
    if (s.money < 0) target -= 25;
    target = clamp(target, 5, 100);
    const morale = m.morale + (target - m.morale) * 0.05;
    return { ...m, morale: +clamp(morale, 0, 100).toFixed(2) };
  });
  return { ...s, staff };
}

export const ROLE_LIST: StaffRole[] = STAFF_ROLES;

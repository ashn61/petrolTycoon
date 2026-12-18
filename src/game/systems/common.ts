// Shared immutable state helpers used by all systems.

import { levelOf } from '../derived';
import type { ExpenseCategory, GameState, IncomeCategory, Notification } from '../types';

export type ActionResult = { ok: true; state: GameState } | { ok: false; error: string };

let counter = 0;
export const uid = () => `${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function addIncome(s: GameState, cat: IncomeCategory, amount: number): GameState {
  if (!Number.isFinite(amount) || amount === 0) return s;
  return {
    ...s,
    money: s.money + amount,
    today: { ...s.today, income: { ...s.today.income, [cat]: s.today.income[cat] + amount } },
    stats: cat === 'quest' ? s.stats : { ...s.stats, totalRevenue: s.stats.totalRevenue + amount },
    dayRevenue: cat === 'quest' ? s.dayRevenue : s.dayRevenue + amount,
  };
}

export function addExpense(s: GameState, cat: ExpenseCategory, amount: number): GameState {
  if (!Number.isFinite(amount) || amount === 0) return s;
  return {
    ...s,
    money: s.money - amount,
    today: { ...s.today, expense: { ...s.today.expense, [cat]: s.today.expense[cat] + amount } },
  };
}

export function notify(s: GameState, text: string, kind: Notification['kind'] = 'info'): GameState {
  const n: Notification = { id: uid(), text, kind, time: s.time };
  return { ...s, notifications: [...s.notifications.slice(-29), n] };
}

export function addXp(s: GameState, amount: number): GameState {
  const before = levelOf(s.xp);
  let next: GameState = { ...s, xp: s.xp + amount };
  const after = levelOf(next.xp);
  if (after > before) next = notify(next, `🎉 İstasyon seviyesi ${after} oldu! Yeni yatırımlar açıldı.`, 'success');
  return next;
}

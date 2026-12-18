import { useGame } from '../../game/store';
import { dailySalaries, electricityPerHour, maintenancePerDay, sumRecord } from '../../game/derived';
import { LOAN } from '../../game/config/balance';
import type { DayLedger, ExpenseCategory, IncomeCategory } from '../../game/types';
import { Button, Card, MiniBars, Stat, tl } from '../kit';

export const INCOME_LABELS: Record<IncomeCategory, string> = {
  fuel: 'Akaryakıt satışı',
  market: 'Market satışı',
  wash: 'Oto yıkama',
  service: 'Lastik & bakım',
  truckPark: 'TIR parkı',
  quest: 'Görev ödülleri',
  other: 'Diğer',
};
export const EXPENSE_LABELS: Record<ExpenseCategory, string> = {
  fuelPurchase: 'Yakıt alımı',
  goodsPurchase: 'Ürün & sarf malzeme',
  salaries: 'Maaşlar',
  electricity: 'Elektrik',
  maintenance: 'Bakım & işletme',
  investment: 'Yatırımlar',
  interest: 'Kredi faizi',
  hiring: 'İşe alım',
};

export function LedgerTable({ ledger }: { ledger: DayLedger }) {
  const inc = sumRecord(ledger.income);
  const exp = sumRecord(ledger.expense);
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div>
        <div className="mb-1 text-xs font-semibold text-emerald-400">Gelirler</div>
        {(Object.keys(INCOME_LABELS) as IncomeCategory[]).map((k) =>
          ledger.income[k] ? (
            <div key={k} className="flex justify-between border-b border-slate-700/40 py-1 text-xs">
              <span className="text-slate-300">{INCOME_LABELS[k]}</span>
              <span className="tabular-nums">{tl(ledger.income[k])}</span>
            </div>
          ) : null,
        )}
        <div className="flex justify-between py-1 text-sm font-bold">
          <span>Toplam</span>
          <span className="text-emerald-400">{tl(inc)}</span>
        </div>
      </div>
      <div>
        <div className="mb-1 text-xs font-semibold text-rose-400">Giderler</div>
        {(Object.keys(EXPENSE_LABELS) as ExpenseCategory[]).map((k) =>
          ledger.expense[k] ? (
            <div key={k} className="flex justify-between border-b border-slate-700/40 py-1 text-xs">
              <span className="text-slate-300">{EXPENSE_LABELS[k]}</span>
              <span className="tabular-nums">{tl(ledger.expense[k])}</span>
            </div>
          ) : null,
        )}
        <div className="flex justify-between py-1 text-sm font-bold">
          <span>Toplam</span>
          <span className="text-rose-400">{tl(exp)}</span>
        </div>
      </div>
      <div className="flex justify-between rounded-lg bg-slate-900/60 px-3 py-2 text-sm font-bold sm:col-span-2">
        <span>Net (nakit akışı)</span>
        <span className={inc - exp >= 0 ? 'text-emerald-400' : 'text-rose-400'}>{tl(inc - exp)}</span>
      </div>
    </div>
  );
}

export function FinancePanel() {
  const g = useGame((s) => s.game);
  const takeLoan = useGame((s) => s.takeLoan);
  const repayLoan = useGame((s) => s.repayLoan);
  const last14 = g.history.slice(-14);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Kasa" value={tl(g.money)} tone={g.money < 0 ? 'text-rose-400' : 'text-emerald-400'} />
        <Stat label="Günlük maaş" value={tl(dailySalaries(g))} />
        <Stat label="Elektrik (saatlik)" value={tl(electricityPerHour(g))} />
        <Stat label="Bakım (günlük)" value={tl(maintenancePerDay(g))} />
      </div>
      <Card title={`Bugün (Gün ${g.today.day})`}>
        <LedgerTable ledger={g.today} />
        <div className="mt-2 text-[11px] text-slate-400">Maaşlar, bakım giderleri ve kredi faizi gün sonunda (00:00) otomatik ödenir.</div>
      </Card>
      <Card title="Son 14 gün — net nakit akışı">
        <MiniBars data={last14.map((d) => ({ label: `G${d.day}`, value: sumRecord(d.income) - sumRecord(d.expense) }))} color="#10b981" format={(v) => tl(v)} />
      </Card>
      <Card title="Banka kredisi" right={<span className="text-[11px] text-slate-400">Günlük faiz %{(LOAN.dailyRate * 100).toFixed(1)}</span>}>
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Kredi borcu" value={tl(g.loan.principal)} tone={g.loan.principal ? 'text-amber-300' : 'text-slate-100'} />
          <Stat label="Günlük faiz" value={tl(g.loan.principal * g.loan.dailyRate)} />
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button onClick={() => takeLoan(LOAN.step)} disabled={g.loan.principal + LOAN.step > LOAN.maxPrincipal}>
            +{tl(LOAN.step)} kredi çek
          </Button>
          <Button variant="secondary" onClick={() => repayLoan(LOAN.step)} disabled={!g.loan.principal || g.money < Math.min(LOAN.step, g.loan.principal)}>
            {tl(Math.min(LOAN.step, g.loan.principal || LOAN.step))} öde
          </Button>
          <Button variant="secondary" onClick={() => repayLoan(g.loan.principal)} disabled={!g.loan.principal || g.money < g.loan.principal}>
            Tamamını kapat
          </Button>
        </div>
        <div className="mt-1 text-[11px] text-slate-400">Limit: {tl(LOAN.maxPrincipal)}. Kasa 3 gün üst üste ekside kalırsa iflas edersin.</div>
      </Card>
    </div>
  );
}

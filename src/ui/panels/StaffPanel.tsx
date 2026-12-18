import { useState } from 'react';
import { useGame } from '../../game/store';
import { dayOf, has, marketWage, memberEfficiency, staffOf } from '../../game/derived';
import { STAFF_ROLES_CONFIG } from '../../game/config/balance';
import { STAFF_ROLES, type StaffRole } from '../../game/types';
import { Bar, Button, Card, NumberField, Stat, Tabs, tl } from '../kit';

export function StaffPanel() {
  const g = useGame((s) => s.game);
  const hire = useGame((s) => s.hire);
  const fire = useGame((s) => s.fire);
  const setSalary = useGame((s) => s.setSalary);
  const setAutoOrder = useGame((s) => s.setAutoOrder);
  const [tab, setTab] = useState<'kadro' | 'aday'>('kadro');
  const [confirm, setConfirm] = useState<string | null>(null);
  const roleNeeded = (r: StaffRole) => r !== 'yikamaci' || has(g, 'car_wash');

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Çalışan" value={g.staff.length} />
        <Stat label="Günlük maaş" value={tl(g.staff.reduce((a, m) => a + m.salary, 0))} />
        <Stat label="Ort. moral" value={g.staff.length ? `%${Math.round(g.staff.reduce((a, m) => a + m.morale, 0) / g.staff.length)}` : '—'} />
        <Stat label="Yönetici" value={staffOf(g, 'yonetici').length ? 'Var' : 'Yok'} />
      </div>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'kadro', label: `Kadro (${g.staff.length})` },
          { id: 'aday', label: `İş başvuruları (${g.candidates.length})` },
        ]}
      />
      {tab === 'kadro' && (
        <div className="space-y-2">
          {!g.staff.length && (
            <Card>
              <div className="text-sm text-slate-300">Henüz personelin yok. Her şeyi sen yapıyorsun: ödemeler yavaş, temizlik zor. “İş başvuruları” sekmesinden personel al.</div>
            </Card>
          )}
          {STAFF_ROLES.map((role) => {
            const list = staffOf(g, role);
            if (!list.length) return null;
            return (
              <Card key={role} title={`${STAFF_ROLES_CONFIG[role].icon} ${STAFF_ROLES_CONFIG[role].name} (${list.length})`}>
                <div className="space-y-2">
                  {list.map((m) => {
                    const eff = memberEfficiency(g, m);
                    const fair = marketWage(m.role, m.skill);
                    return (
                      <div key={m.id} className="rounded-lg bg-slate-900/50 p-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-sm font-semibold">{m.name}</div>
                            <div className="text-[11px] text-slate-400">
                              Yetenek %{Math.round(m.skill * 100)} · {dayOf(g.time) - m.hiredDay} gündür çalışıyor · Piyasa ücreti {tl(fair)}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <NumberField value={m.salary} step={50} suffix="₺/gün" onCommit={(v) => setSalary(m.id, v)} />
                            {confirm === m.id ? (
                              <>
                                <Button small variant="danger" onClick={() => { fire(m.id); setConfirm(null); }}>Onayla</Button>
                                <Button small variant="ghost" onClick={() => setConfirm(null)}>Vazgeç</Button>
                              </>
                            ) : (
                              <Button small variant="secondary" onClick={() => setConfirm(m.id)}>Çıkar</Button>
                            )}
                          </div>
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-3 text-[11px]">
                          <div>
                            <div className="mb-0.5 flex justify-between text-slate-400"><span>Verimlilik</span><span>%{Math.round(eff * 100)}</span></div>
                            <Bar value={eff} color="bg-sky-500" />
                          </div>
                          <div>
                            <div className="mb-0.5 flex justify-between text-slate-400"><span>Moral</span><span>%{Math.round(m.morale)}</span></div>
                            <Bar value={m.morale / 100} color={m.morale > 60 ? 'bg-emerald-500' : m.morale > 35 ? 'bg-amber-500' : 'bg-rose-500'} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })}
          {staffOf(g, 'yonetici').length > 0 && (
            <Card title="💼 Yönetici yetkileri">
              <label className="flex cursor-pointer items-center justify-between gap-2 text-sm">
                <span>
                  Otomatik yakıt siparişi
                  <span className="block text-[11px] text-slate-400">Tank %30’un altına düşünce Marmara Enerji’den %85’e tamamlar.</span>
                </span>
                <input type="checkbox" className="h-5 w-5 accent-amber-500" checked={g.autoOrder} onChange={(e) => setAutoOrder(e.target.checked)} />
              </label>
            </Card>
          )}
        </div>
      )}
      {tab === 'aday' && (
        <div className="space-y-2">
          <div className="text-[11px] text-slate-400">Başvurular her gün yenilenir. İşe alım ücreti: 1 günlük maaş. Maaşı piyasanın üzerinde olan çalışanın morali yükselir.</div>
          {STAFF_ROLES.map((role) => {
            const list = g.candidates.filter((c) => c.role === role);
            const cfg = STAFF_ROLES_CONFIG[role];
            return (
              <Card key={role} title={`${cfg.icon} ${cfg.name}`} right={!roleNeeded(role) ? <span className="text-[10px] text-amber-300">Oto yıkama yok</span> : undefined}>
                <div className="mb-2 text-[11px] text-slate-400">{cfg.description}</div>
                {!list.length && <div className="text-xs text-slate-500">Bugün başka başvuru yok.</div>}
                <div className="space-y-1.5">
                  {list.map((c) => (
                    <div key={c.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/50 p-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">{c.name}</div>
                        <div className="flex items-center gap-2 text-[11px] text-slate-400">
                          <span>Yetenek</span>
                          <Bar value={c.skill} color="bg-sky-500" className="w-16" />
                          <span>%{Math.round(c.skill * 100)}</span>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="text-xs tabular-nums">{tl(c.askingSalary)}/gün</span>
                        <Button small onClick={() => hire(c.id)} disabled={g.money < c.askingSalary}>İşe al</Button>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

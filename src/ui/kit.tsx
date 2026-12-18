// Small shared UI primitives.

import { useEffect, useState, type ReactNode } from 'react';

export const tl = (n: number, digits = 0) =>
  `${n < 0 ? '-' : ''}${Math.abs(n).toLocaleString('tr-TR', { minimumFractionDigits: digits, maximumFractionDigits: digits })} ₺`;
export const num = (n: number, digits = 0) => n.toLocaleString('tr-TR', { minimumFractionDigits: digits, maximumFractionDigits: digits });

export function Card({ title, right, children, className = '' }: { title?: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-xl border border-slate-700/60 bg-slate-800/60 p-3 ${className}`}>
      {(title || right) && (
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="text-sm font-semibold text-slate-100">{title}</div>
          {right}
        </div>
      )}
      {children}
    </div>
  );
}

type BtnVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'success';
const VARIANTS: Record<BtnVariant, string> = {
  primary: 'bg-amber-500 text-slate-950 hover:bg-amber-400',
  success: 'bg-emerald-500 text-slate-950 hover:bg-emerald-400',
  secondary: 'bg-slate-700 text-slate-100 hover:bg-slate-600',
  danger: 'bg-rose-600 text-white hover:bg-rose-500',
  ghost: 'bg-transparent text-slate-300 hover:bg-slate-700/60',
};
export function Button({
  children,
  onClick,
  variant = 'primary',
  disabled,
  className = '',
  title,
  small,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: BtnVariant;
  disabled?: boolean;
  className?: string;
  title?: string;
  small?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`${small ? 'px-2 py-1 text-xs' : 'px-3 py-2 text-sm'} rounded-lg font-semibold transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100 ${VARIANTS[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Stat({ label, value, tone = 'text-slate-100', sub }: { label: string; value: ReactNode; tone?: string; sub?: ReactNode }) {
  return (
    <div className="rounded-lg bg-slate-900/60 px-3 py-2">
      <div className="text-[11px] uppercase tracking-wide text-slate-400">{label}</div>
      <div className={`text-base font-bold tabular-nums ${tone}`}>{value}</div>
      {sub && <div className="text-[11px] text-slate-400">{sub}</div>}
    </div>
  );
}

export function Bar({ value, color = 'bg-emerald-500', className = '' }: { value: number; color?: string; className?: string }) {
  return (
    <div className={`h-2 overflow-hidden rounded-full bg-slate-700 ${/\bw-/.test(className) ? '' : 'w-full'} ${className}`}>
      <div className={`h-full rounded-full ${color} transition-all`} style={{ width: `${Math.max(0, Math.min(100, value * 100))}%` }} />
    </div>
  );
}

/** Numeric input committed on blur/enter, with +/- steppers. */
export function NumberField({
  value,
  onCommit,
  step = 1,
  digits = 0,
  suffix,
  min,
  max,
}: {
  value: number;
  onCommit: (v: number) => void;
  step?: number;
  digits?: number;
  suffix?: string;
  min?: number;
  max?: number;
}) {
  const [text, setText] = useState(value.toFixed(digits));
  const [focus, setFocus] = useState(false);
  useEffect(() => {
    if (!focus) setText(value.toFixed(digits));
  }, [value, digits, focus]);
  const commit = (v: number) => {
    let x = v;
    if (min !== undefined) x = Math.max(min, x);
    if (max !== undefined) x = Math.min(max, x);
    if (Number.isFinite(x)) onCommit(+x.toFixed(digits));
  };
  return (
    <div className="flex items-center gap-1">
      <button type="button" className="h-8 w-8 rounded-md bg-slate-700 font-bold hover:bg-slate-600 active:scale-95" onClick={() => commit(value - step)}>
        −
      </button>
      <div className="relative">
        <input
          inputMode="decimal"
          className="h-8 w-24 rounded-md border border-slate-600 bg-slate-900 px-2 text-right text-sm tabular-nums outline-none focus:border-amber-500"
          value={text}
          onFocus={() => setFocus(true)}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => {
            setFocus(false);
            commit(parseFloat(text.replace(',', '.')));
          }}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
      </div>
      <button type="button" className="h-8 w-8 rounded-md bg-slate-700 font-bold hover:bg-slate-600 active:scale-95" onClick={() => commit(value + step)}>
        +
      </button>
      {suffix && <span className="text-xs text-slate-400">{suffix}</span>}
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="mb-3 flex gap-1 overflow-x-auto rounded-lg bg-slate-900/60 p-1 scroll-thin">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onChange(t.id)}
          className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition ${value === t.id ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-700'}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** Simple SVG bar chart. */
export function MiniBars({ data, color = '#f59e0b', height = 90, format = (v: number) => num(v) }: { data: { label: string; value: number }[]; color?: string; height?: number; format?: (v: number) => string }) {
  if (!data.length) return <div className="py-6 text-center text-xs text-slate-500">Henüz veri yok — ilk gün tamamlandığında görünecek.</div>;
  const max = Math.max(1, ...data.map((d) => Math.abs(d.value)));
  const w = 100 / data.length;
  return (
    <div>
      <svg viewBox={`0 0 100 ${height}`} className="w-full" preserveAspectRatio="none" style={{ height }}>
        {data.map((d, i) => {
          const h = (Math.abs(d.value) / max) * (height - 4);
          return (
            <rect key={i} x={i * w + w * 0.15} y={height - h} width={w * 0.7} height={h} rx={0.8} fill={d.value < 0 ? '#f43f5e' : color}>
              <title>{`${d.label}: ${format(d.value)}`}</title>
            </rect>
          );
        })}
      </svg>
      <div className="mt-1 flex justify-between text-[10px] text-slate-500">
        <span>{data[0].label}</span>
        <span>{data[data.length - 1].label}</span>
      </div>
    </div>
  );
}

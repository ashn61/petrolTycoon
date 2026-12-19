// Game icon set: hand-built duotone SVG icons in the station's brand style.
// Body uses currentColor, accents use the amber brand colour.

import type { ReactNode } from 'react';

export type IconName =
  | 'pump' | 'wallet' | 'staff' | 'store' | 'build' | 'tanker' | 'trophy' | 'chart' | 'map' | 'gear'
  | 'cash' | 'income' | 'expense' | 'car' | 'smile' | 'star' | 'sun' | 'cloud' | 'rain' | 'fog' | 'moon'
  | 'pause' | 'play' | 'flag' | 'clock' | 'podium' | 'help';

const A = '#f59e0b'; // amber accent
const T = '#14b8a6'; // teal accent

const P: Record<IconName, ReactNode> = {
  pump: (
    <>
      <rect x="3.5" y="3" width="10" height="18" rx="2" fill="currentColor" fillOpacity=".18" />
      <rect x="3.5" y="3" width="10" height="18" rx="2" />
      <rect x="5.8" y="5.5" width="5.4" height="4" rx="1" fill={A} stroke="none" />
      <path d="M2.5 21h12" />
      <path d="M13.5 8h2.2a2 2 0 0 1 2 2v6.5a1.5 1.5 0 0 0 3 0V8.2L18 5.5" />
      <circle cx="8.5" cy="15" r="1.6" fill={T} stroke="none" />
    </>
  ),
  wallet: (
    <>
      <path d="M4 7.5h14.5a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11" fill="currentColor" fillOpacity=".18" />
      <path d="M4 7.5h14.5a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11" />
      <rect x="15" y="11.5" width="6" height="4" rx="1.2" fill={A} stroke="none" />
      <circle cx="17" cy="13.5" r=".9" fill="#0f172a" stroke="none" />
    </>
  ),
  staff: (
    <>
      <circle cx="9" cy="8" r="3.3" fill="currentColor" fillOpacity=".18" />
      <circle cx="9" cy="8" r="3.3" />
      <path d="M5.6 6.6h6.8l-.6-2.2H6.2z" fill={A} stroke="none" />
      <path d="M2.8 20c.4-3.6 2.9-5.8 6.2-5.8s5.8 2.2 6.2 5.8z" fill="currentColor" fillOpacity=".18" />
      <path d="M2.8 20c.4-3.6 2.9-5.8 6.2-5.8s5.8 2.2 6.2 5.8" />
      <circle cx="16.6" cy="9.2" r="2.5" />
      <path d="M16.5 14.2c2.6.2 4.4 2.1 4.7 5" />
    </>
  ),
  store: (
    <>
      <path d="M4 10v10h16V10" fill="currentColor" fillOpacity=".18" />
      <path d="M4 10v10h16V10" />
      <path d="M3 10l1.6-6h14.8L21 10z" fill={A} stroke="none" />
      <path d="M3 10c0 1.4 1.1 2.4 2.4 2.4S7.8 11.4 7.8 10c0 1.4 1.1 2.4 2.4 2.4s2.4-1 2.4-2.4c0 1.4 1 2.4 2.4 2.4s2.4-1 2.4-2.4c0 1.4 1.1 2.4 2.4 2.4S21 11.4 21 10" />
      <rect x="10" y="15" width="4" height="5" rx=".6" fill={T} stroke="none" />
    </>
  ),
  build: (
    <>
      <path d="M6 21V4h1.8v17" />
      <path d="M6.9 4L20 7.2H4" />
      <path d="M17.5 7.2v4.3" />
      <rect x="15.4" y="11.5" width="4.2" height="3.2" rx=".6" fill={A} stroke="none" />
      <path d="M6 9l1.8 2.5M7.8 9L6 11.5M6 14l1.8 2.5M7.8 14L6 16.5" strokeWidth="1.2" />
      <path d="M3 21h10" />
      <rect x="10" y="16.5" width="4.5" height="4.5" rx=".6" fill="currentColor" fillOpacity=".25" />
    </>
  ),
  tanker: (
    <>
      <rect x="2" y="7" width="12.5" height="8" rx="4" fill="currentColor" fillOpacity=".18" />
      <rect x="2" y="7" width="12.5" height="8" rx="4" />
      <path d="M5 11h6.5" stroke={A} strokeWidth="2.4" />
      <path d="M14.5 9.5h3.2l2.8 3v4h-6z" fill={T} fillOpacity=".5" />
      <path d="M14.5 9.5h3.2l2.8 3v4h-6M2 15v1.5h12.5" />
      <circle cx="6" cy="18" r="1.8" fill="#0f172a" />
      <circle cx="17" cy="18" r="1.8" fill="#0f172a" />
    </>
  ),
  trophy: (
    <>
      <path d="M7 4h10v5a5 5 0 0 1-10 0z" fill={A} stroke="none" />
      <path d="M7 4h10v5a5 5 0 0 1-10 0z" />
      <path d="M7 6H4.2c0 2.6 1.2 4 3.2 4.4M17 6h2.8c0 2.6-1.2 4-3.2 4.4" />
      <path d="M12 14v3.5M8 20.5h8l-.8-3H8.8z" fill="currentColor" fillOpacity=".25" />
      <path d="M10.5 7.2l1.5-1 1.5 1" stroke="#fff7" />
    </>
  ),
  chart: (
    <>
      <path d="M3.5 20.5h17" />
      <rect x="5" y="12" width="3.2" height="8.5" rx=".8" fill="currentColor" fillOpacity=".3" />
      <rect x="10.4" y="8" width="3.2" height="12.5" rx=".8" fill={T} stroke="none" />
      <rect x="15.8" y="4" width="3.2" height="16.5" rx=".8" fill={A} stroke="none" />
    </>
  ),
  map: (
    <>
      <path d="M3 6.5l5.5-2.5 7 2.5L21 4v13.5L15.5 20l-7-2.5L3 20z" fill="currentColor" fillOpacity=".18" />
      <path d="M3 6.5l5.5-2.5 7 2.5L21 4v13.5L15.5 20l-7-2.5L3 20zM8.5 4v13.5M15.5 6.5V20" />
      <path d="M12 9.2a2.3 2.3 0 1 1 0 .01M12 14.4l-1.6-2.8h3.2z" fill={A} stroke="none" />
    </>
  ),
  gear: (
    <>
      <path d="M12 3l1.6 2.2 2.7-.5.5 2.7L19 9l-1 2.6 1 2.4-2.2 1.6-.5 2.7-2.7-.5L12 20l-1.6-2.2-2.7.5-.5-2.7L5 14l1-2.4L5 9l2.2-1.6.5-2.7 2.7.5z" fill="currentColor" fillOpacity=".18" />
      <path d="M12 3l1.6 2.2 2.7-.5.5 2.7L19 9l-1 2.6 1 2.4-2.2 1.6-.5 2.7-2.7-.5L12 20l-1.6-2.2-2.7.5-.5-2.7L5 14l1-2.4L5 9l2.2-1.6.5-2.7 2.7.5z" />
      <circle cx="12" cy="11.6" r="2.8" fill={A} stroke="none" />
    </>
  ),
  cash: (
    <>
      <rect x="2.5" y="6" width="19" height="12" rx="2" fill="currentColor" fillOpacity=".18" />
      <rect x="2.5" y="6" width="19" height="12" rx="2" />
      <circle cx="12" cy="12" r="3" fill={A} stroke="none" />
      <path d="M5.5 9v6M18.5 9v6" />
    </>
  ),
  income: (
    <>
      <path d="M3 17l5.5-5.5 4 4L21 7" />
      <path d="M15.5 7H21v5.5" stroke={A} />
    </>
  ),
  expense: (
    <>
      <path d="M3 7l5.5 5.5 4-4L21 17" />
      <path d="M15.5 17H21v-5.5" stroke="#fb7185" />
    </>
  ),
  car: (
    <>
      <path d="M3 15.5v-3l2.2-5h13.6l2.2 5v3z" fill="currentColor" fillOpacity=".18" />
      <path d="M3 15.5v-3l2.2-5h13.6l2.2 5v3zM3 12.5h18" />
      <path d="M7 7.5l-1.2 5h12.4L17 7.5" fill={T} fillOpacity=".55" stroke="none" />
      <circle cx="7" cy="16.5" r="1.9" fill="#0f172a" />
      <circle cx="17" cy="16.5" r="1.9" fill="#0f172a" />
    </>
  ),
  smile: (
    <>
      <circle cx="12" cy="12" r="8.5" fill={A} fillOpacity=".3" />
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8.2 13.8c1 1.6 2.3 2.4 3.8 2.4s2.8-.8 3.8-2.4" />
      <circle cx="9" cy="9.8" r=".9" fill="currentColor" />
      <circle cx="15" cy="9.8" r=".9" fill="currentColor" />
    </>
  ),
  star: (
    <>
      <path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6-4.5-4.1 6-.7z" fill={A} stroke="none" />
      <path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6-4.5-4.1 6-.7z" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4.2" fill={A} stroke={A} />
      <path d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" stroke={A} />
    </>
  ),
  cloud: (
    <>
      <circle cx="8.5" cy="8" r="3" fill={A} stroke="none" />
      <path d="M7 19h10.5a3.8 3.8 0 0 0 .4-7.6A5.2 5.2 0 0 0 8 10.8 4.1 4.1 0 0 0 7 19z" fill="#e2e8f0" stroke="#e2e8f0" />
    </>
  ),
  rain: (
    <>
      <path d="M7 14.5h10.5a3.6 3.6 0 0 0 .4-7.2A5 5 0 0 0 8.3 6.7 3.9 3.9 0 0 0 7 14.5z" fill="#94a3b8" stroke="#94a3b8" />
      <path d="M8 17.5l-1 2.5M12 17.5l-1 2.5M16 17.5l-1 2.5" stroke="#38bdf8" />
    </>
  ),
  fog: (
    <>
      <path d="M4 8h12M6 12h14M3 16h13M8 20h10" stroke="#cbd5e1" />
    </>
  ),
  moon: (
    <>
      <path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z" fill="#fde68a" stroke="#fde68a" />
    </>
  ),
  pause: (
    <>
      <rect x="6.5" y="5" width="3.8" height="14" rx="1" fill="currentColor" stroke="none" />
      <rect x="13.7" y="5" width="3.8" height="14" rx="1" fill="currentColor" stroke="none" />
    </>
  ),
  play: <path d="M8 5v14l11-7z" fill="currentColor" stroke="none" />,
  flag: (
    <>
      <path d="M5 21V4" />
      <path d="M5 4.5h12l-2.5 4 2.5 4H5" fill={A} stroke={A} />
    </>
  ),
  podium: (
    <>
      <rect x="9" y="7" width="6" height="14" rx="1" fill={A} fillOpacity=".35" stroke={A} />
      <rect x="2.5" y="11" width="6.5" height="10" rx="1" fill="currentColor" fillOpacity=".18" />
      <rect x="15" y="13.5" width="6.5" height="7.5" rx="1" fill="currentColor" fillOpacity=".18" />
      <path d="M12 2.5l.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2L9.1 4.6l2-.3z" fill={A} stroke="none" />
    </>
  ),
  help: (
    <>
      <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity=".15" />
      <circle cx="12" cy="12" r="9" />
      <path d="M9.6 9.3a2.5 2.5 0 0 1 4.8 1c0 1.7-2.4 2.1-2.4 3.6" stroke={A} />
      <circle cx="12" cy="17" r=".6" fill={A} stroke={A} />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity=".18" />
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7v5.2l3.2 2" stroke={A} />
    </>
  ),
};

export function Icon({ name, className = 'h-5 w-5', title }: { name: IconName; className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden={title ? undefined : true} role={title ? 'img' : undefined}>
      {title && <title>{title}</title>}
      {P[name]}
    </svg>
  );
}

export const WEATHER_ICON: Record<string, IconName> = { gunesli: 'sun', bulutlu: 'cloud', yagmurlu: 'rain', sisli: 'fog' };

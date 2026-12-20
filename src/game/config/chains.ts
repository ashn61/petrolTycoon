// Fictional fuel-station chains that compete with the player all over Turkey.
// (No imports: used by the world generator and the rival system alike.)

export type ChainStrategy = 'ucuz' | 'dengeli' | 'premium';

export interface ChainDef {
  id: string;
  name: string;
  short: string;
  color: string;
  strategy: ChainStrategy;
  /** share of the pre-existing stations (weight) */
  weight: number;
  /** a single local owner per station, not a chain: never expands, no league table */
  independent?: boolean;
}

export const CHAINS: ChainDef[] = [
  { id: 'kartal', name: 'Kartal Akaryakıt', short: 'Kartal', color: '#dc2626', strategy: 'ucuz', weight: 16 },
  { id: 'mavi', name: 'Mavi Damla Enerji', short: 'Mavi Damla', color: '#2563eb', strategy: 'premium', weight: 14 },
  { id: 'ekoyol', name: 'Ekoyol Petrol', short: 'Ekoyol', color: '#16a34a', strategy: 'dengeli', weight: 13 },
  { id: 'anadolu', name: 'Anadolu Enerji', short: 'Anadolu', color: '#9333ea', strategy: 'dengeli', weight: 12 },
  { id: 'yildiz', name: 'Yıldız Petrol', short: 'Yıldız', color: '#0891b2', strategy: 'premium', weight: 10 },
  { id: 'bereket', name: 'Bereket Akaryakıt', short: 'Bereket', color: '#db2777', strategy: 'ucuz', weight: 10 },
  { id: 'bagimsiz', name: 'Bağımsız İstasyonlar', short: 'Bağımsız', color: '#64748b', strategy: 'dengeli', weight: 25, independent: true },
];

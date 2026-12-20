// Suppliers, upgrades and quests.

import type { GameState, UpgradeId } from '../types';

export interface SupplierConfig {
  id: string;
  name: string;
  priceMul: number;
  deliveryHours: number;
  minLiters: number;
  description: string;
}

export const SUPPLIERS: SupplierConfig[] = [
  { id: 'anadolu', name: 'Anadolu Rafineri Dağıtım', priceMul: 0.97, deliveryHours: 10, minLiters: 3000, description: 'En ucuz fiyat, yavaş teslimat, yüksek minimum sipariş.' },
  { id: 'marmara', name: 'Marmara Enerji', priceMul: 1.0, deliveryHours: 4, minLiters: 1000, description: 'Dengeli fiyat ve teslimat süresi.' },
  { id: 'ekspres', name: 'Ekspres Akaryakıt Lojistik', priceMul: 1.045, deliveryHours: 1, minLiters: 500, description: 'Pahalı ama 1 saatte teslim.' },
];

export type UpgradeCategory = 'pompa' | 'market' | 'hizmet' | 'konfor' | 'altyapi' | 'pazarlama' | 'arazi';

/** Numeric effects of an upgrade; multipliers stack multiplicatively, the rest add up. */
export interface UpgradeMods {
  traffic?: number;
  heavy?: number;
  satisfaction?: number;
  cleanPerHour?: number;
  reputationPerHour?: number;
  electricity?: number;
  electricityAdd?: number;
  maintenance?: number;
  marketSales?: number;
  washDemand?: number;
  serviceDemand?: number;
  passive?: number;
  morale?: number;
  overhead?: number;
  flow?: number;
  wholesale?: number;
  fuelPremium?: number;
}

export interface UpgradeConfig {
  id: UpgradeId;
  name: string;
  description: string;
  effect: string;
  cost: number;
  level: number;
  requires: UpgradeId[];
  category: UpgradeCategory;
  icon: string;
  mods?: UpgradeMods;
  /** only buildable in these regions */
  /** only for stations on the sea shore */
  seaside?: boolean;
}

export const UPGRADES: UpgradeConfig[] = [
  { id: 'sign_pylon', name: 'LED Fiyat Totemi', category: 'altyapi', icon: '🪧', cost: 30_000, level: 1, requires: [], description: 'Yoldan görülen dijital fiyat panosu.', effect: '+%15 müşteri trafiği' },
  { id: 'pump_island_2', name: '2. Pompa Adası', category: 'pompa', icon: '⛽', cost: 85_000, level: 2, requires: [], description: 'İki yeni dolum noktası ve kanopi genişletmesi.', effect: '+2 pompa' },
  { id: 'lpg_unit', name: 'LPG Ünitesi', category: 'pompa', icon: '🟠', cost: 55_000, level: 2, requires: [], description: 'LPG tankı ve tüm pompalara LPG tabancası.', effect: 'LPG satışı açılır' },
  { id: 'market_2', name: 'Marketi Geliştir (Sv.2)', category: 'market', icon: '🏪', cost: 60_000, level: 2, requires: [], description: 'Daha geniş raflar ve kahve makinesi.', effect: 'Kapasite ×2, kahve, +%25 satış' },
  { id: 'tanks_2', name: 'Büyük Yakıt Tankları', category: 'altyapi', icon: '🛢️', cost: 90_000, level: 3, requires: [], description: 'Yer altı tank kapasitesi iki katına çıkar.', effect: 'Tank kapasitesi ×2' },
  { id: 'canopy_led', name: 'LED Kanopi Aydınlatma', category: 'altyapi', icon: '💡', cost: 25_000, level: 2, requires: [], description: 'Gece daha parlak, daha ucuz aydınlatma.', effect: '-%30 elektrik, +%20 gece müşterisi' },
  { id: 'car_wash', name: 'Oto Yıkama', category: 'hizmet', icon: '🚿', cost: 130_000, level: 3, requires: [], description: 'Manuel oto yıkama bölmesi. Yıkama personeli gerekir.', effect: 'Yıkama geliri' },
  { id: 'fast_pumps', name: 'Yüksek Debili Pompalar', category: 'pompa', icon: '⚡', cost: 110_000, level: 4, requires: [], description: 'Tüm pompalar daha hızlı dolum yapar.', effect: 'Dolum hızı 12 → 20 L/dk' },
  { id: 'land_north', name: 'Kuzey Arazisi', category: 'arazi', icon: '🗺️', cost: 160_000, level: 3, requires: [], description: 'İstasyonun arkasındaki boş arsa.', effect: '3. pompa adası ve mega depolama için alan' },
  { id: 'market_3', name: 'Süpermarket (Sv.3)', category: 'market', icon: '🛒', cost: 150_000, level: 4, requires: ['market_2'], description: 'Sıcak yiyecek bölümü ve geniş ürün yelpazesi.', effect: 'Kapasite ×3.5, sandviç, +%50 satış' },
  { id: 'land_west', name: 'Batı Arazisi', category: 'arazi', icon: '🗺️', cost: 200_000, level: 4, requires: [], description: 'Yol kenarındaki batı parseli.', effect: 'Lastik & bakım servisi için alan' },
  { id: 'service', name: 'Lastik & Bakım Servisi', category: 'hizmet', icon: '🔧', cost: 180_000, level: 4, requires: ['land_west'], description: 'İki bölmeli servis atölyesi.', effect: 'Servis geliri, ayrı müşteri akışı' },
  { id: 'pump_island_3', name: '3. Pompa Adası', category: 'pompa', icon: '⛽', cost: 170_000, level: 5, requires: ['land_north', 'pump_island_2'], description: 'Kuzey arazisine iki dolum noktası daha.', effect: '+2 pompa' },
  { id: 'decor', name: 'Peyzaj & Dekorasyon', category: 'altyapi', icon: '🌳', cost: 35_000, level: 3, requires: [], description: 'Ağaçlar, çiçeklikler, oturma alanları.', effect: '+5 memnuniyet, +itibar' },
  { id: 'solar', name: 'Güneş Panelleri', category: 'altyapi', icon: '☀️', cost: 140_000, level: 5, requires: [], description: 'Market ve kanopi çatısına GES.', effect: '-%40 elektrik' },
  { id: 'car_wash_auto', name: 'Otomatik Yıkama Tüneli', category: 'hizmet', icon: '🫧', cost: 220_000, level: 6, requires: ['car_wash'], description: 'Personel gerektirmeyen hızlı fırçalı tünel.', effect: 'Yıkama süresi 9 → 5 dk, personel şartı kalkar' },
  { id: 'tanks_3', name: 'Mega Depolama', category: 'altyapi', icon: '🏭', cost: 240_000, level: 6, requires: ['land_north', 'tanks_2'], description: 'Kuzey arazisine ek depolama.', effect: 'Tank kapasitesi ×3.5' },
  { id: 'land_east', name: 'Doğu Arazisi', category: 'arazi', icon: '🗺️', cost: 260_000, level: 6, requires: [], description: 'Ağır vasıta için geniş parsel.', effect: 'TIR parkı için alan' },
  { id: 'truck_park', name: 'TIR Parkı', category: 'hizmet', icon: '🚛', cost: 200_000, level: 7, requires: ['land_east'], description: 'Ağır vasıta dinlenme ve park alanı.', effect: '+260 TL/saat pasif gelir, +%60 kamyon/otobüs' },
  { id: 'pay_terminal', name: 'Pompada Kartlı Ödeme', category: 'pompa', icon: '💳', cost: 40_000, level: 2, requires: [], description: 'Müşteri pompadan ayrılmadan kartla öder.', effect: 'Pompa başı işlem -0,5 dk', mods: { overhead: -0.5 } },
  { id: 'nozzle_upgrade', name: 'Çift Tabancalı Pompalar', category: 'pompa', icon: '🔫', cost: 65_000, level: 3, requires: [], description: 'Her pompaya ikinci tabanca, daha az bekleme.', effect: 'Dolum hızı +3 L/dk', mods: { flow: 3 } },
  { id: 'premium_fuel', name: 'Premium Yakıt Tabancası', category: 'pompa', icon: '🏎️', cost: 95_000, level: 5, requires: ['pump_island_2'], description: 'Katkılı premium benzin ve motorin seçeneği.', effect: 'Yakıt cirosu +%4', mods: { fuelPremium: 1.04 } },
  { id: 'truck_lane', name: 'Kamyon Mazot Hattı', category: 'pompa', icon: '🚚', cost: 120_000, level: 5, requires: ['fast_pumps'], description: 'Ağır vasıta için yüksek debili ayrı hat.', effect: '+%40 kamyon/otobüs, +3 L/dk', mods: { heavy: 1.4, flow: 3 } },
  { id: 'ev_charger', name: 'Elektrikli Araç Şarj Ünitesi', category: 'pompa', icon: '🔌', cost: 150_000, level: 5, requires: [], description: '2 adet hızlı şarj soketi.', effect: '+180 ₺/saat şarj geliri, +%5 trafik', mods: { passive: 180, traffic: 1.05, electricityAdd: 6 } },
  { id: 'vending', name: 'Otomat Makineleri', category: 'market', icon: '🥤', cost: 15_000, level: 1, requires: [], description: 'İçecek ve atıştırmalık otomatları.', effect: '+40 ₺/saat pasif gelir', mods: { passive: 40 } },
  { id: 'atm', name: 'ATM', category: 'market', icon: '🏧', cost: 20_000, level: 1, requires: [], description: 'Banka ATM\'si için alan kiralaması.', effect: '+25 ₺/saat kira, market satışı +%6', mods: { passive: 25, marketSales: 1.06 } },
  { id: 'bakery', name: 'Fırın & Simit Tezgâhı', category: 'market', icon: '🥐', cost: 75_000, level: 3, requires: ['market_2'], description: 'Taze simit, poğaça ve börek.', effect: 'Market satışı +%20', mods: { marketSales: 1.2 } },
  { id: 'self_checkout', name: 'Self-Checkout Kasalar', category: 'market', icon: '🧾', cost: 65_000, level: 4, requires: ['market_2'], description: 'Kasiyer beklemeden hızlı ödeme.', effect: 'Market satışı +%12, +1 memnuniyet', mods: { marketSales: 1.12, satisfaction: 1 } },
  { id: 'cold_storage', name: 'Soğuk Hava Deposu', category: 'market', icon: '🧊', cost: 85_000, level: 5, requires: ['market_3'], description: 'Dondurma ve taze ürün reyonu.', effect: 'Market satışı +%15', mods: { marketSales: 1.15 } },
  { id: 'air_water', name: 'Hava & Su İstasyonu', category: 'hizmet', icon: '🎈', cost: 12_000, level: 1, requires: [], description: 'Ücretsiz lastik havası ve cam suyu.', effect: '+2 memnuniyet, +%2 trafik', mods: { satisfaction: 2, traffic: 1.02 } },
  { id: 'vacuum', name: 'Jetonlu Süpürge', category: 'hizmet', icon: '🌀', cost: 30_000, level: 2, requires: [], description: 'Self-servis araç içi süpürge.', effect: '+70 ₺/saat pasif gelir', mods: { passive: 70 } },
  { id: 'wash_foam', name: 'Köpüklü Yıkama Paketi', category: 'hizmet', icon: '🧼', cost: 60_000, level: 4, requires: ['car_wash'], description: 'Köpük, cila ve jant temizliği paketleri.', effect: 'Yıkama talebi +%30', mods: { washDemand: 1.3 } },
  { id: 'tire_hotel', name: 'Lastik Oteli', category: 'hizmet', icon: '🛞', cost: 90_000, level: 5, requires: ['service'], description: 'Mevsimlik lastik saklama hizmeti.', effect: 'Servis talebi +%35, +60 ₺/saat', mods: { serviceDemand: 1.35, passive: 60 } },
  { id: 'oil_change', name: 'Hızlı Yağ Değişimi', category: 'hizmet', icon: '🛢️', cost: 110_000, level: 6, requires: ['service'], description: '15 dakikada yağ ve filtre değişimi.', effect: 'Servis talebi +%25', mods: { serviceDemand: 1.25 } },
  { id: 'wc_renovation', name: 'WC Yenileme', category: 'konfor', icon: '🚻', cost: 25_000, level: 1, requires: [], description: 'Modern, temiz tuvaletler.', effect: '+3 memnuniyet, temizlik +1/saat', mods: { satisfaction: 3, cleanPerHour: 1 } },
  { id: 'mescit', name: 'Mescit', category: 'konfor', icon: '🕌', cost: 30_000, level: 2, requires: [], description: 'Yolcular için ibadet alanı.', effect: '+2 memnuniyet, +%10 otobüs/kamyon', mods: { satisfaction: 2, heavy: 1.1 } },
  { id: 'pet_area', name: 'Evcil Hayvan Alanı', category: 'konfor', icon: '🐕', cost: 20_000, level: 3, requires: [], description: 'Gölgeli, çitli köpek gezdirme alanı.', effect: '+1 memnuniyet, +%2 trafik', mods: { satisfaction: 1, traffic: 1.02 } },
  { id: 'picnic', name: 'Kamelya & Mesire Alanı', category: 'konfor', icon: '🧺', cost: 40_000, level: 3, requires: [], description: 'Gölgelikli oturma ve piknik masaları.', effect: '+2 memnuniyet, itibar artışı', mods: { satisfaction: 2, reputationPerHour: 0.05 } },
  { id: 'playground', name: 'Çocuk Oyun Alanı', category: 'konfor', icon: '🛝', cost: 45_000, level: 3, requires: [], description: 'Aileler mola verip markete uğrar.', effect: '+2 memnuniyet, market +%8', mods: { satisfaction: 2, marketSales: 1.08 } },
  { id: 'wifi', name: 'Ücretsiz Wi-Fi & Şarj Noktası', category: 'konfor', icon: '📶', cost: 18_000, level: 2, requires: [], description: 'Telefon şarjı ve internet.', effect: '+1 memnuniyet, market +%4', mods: { satisfaction: 1, marketSales: 1.04 } },
  { id: 'motel', name: 'Yol Moteli', category: 'konfor', icon: '🏨', cost: 450_000, level: 10, requires: ['land_east'], description: '24 odalı ekonomik konaklama.', effect: '+600 ₺/saat, +%20 ağır vasıta', mods: { passive: 600, heavy: 1.2 } },
  { id: 'security_cam', name: 'Güvenlik Kameraları', category: 'altyapi', icon: '📹', cost: 35_000, level: 2, requires: [], description: 'Kayıp-kaçak ve hasar azalır.', effect: 'Bakım gideri -%10, +3 moral', mods: { maintenance: 0.9, morale: 3 } },
  { id: 'staff_lounge', name: 'Personel Dinlenme Odası', category: 'altyapi', icon: '🛋️', cost: 40_000, level: 3, requires: [], description: 'Mutfak ve dinlenme alanı.', effect: 'Personel morali +8', mods: { morale: 8 } },
  { id: 'heat_pump', name: 'Isı Pompası & Yalıtım', category: 'altyapi', icon: '🌡️', cost: 70_000, level: 4, requires: [], description: 'Market ve ofis için verimli iklimlendirme.', effect: 'Elektrik -%15', mods: { electricity: 0.85 } },
  { id: 'smart_tanks', name: 'Akıllı Tank Sensörleri', category: 'altyapi', icon: '📡', cost: 55_000, level: 4, requires: [], description: 'Buharlaşma ve kaçak kaybı izlenir.', effect: 'Yakıt alış fiyatı -%1', mods: { wholesale: 0.99 } },
  { id: 'rainwater', name: 'Yağmur Suyu Geri Dönüşümü', category: 'altyapi', icon: '💧', cost: 45_000, level: 4, requires: ['car_wash'], description: 'Yıkama suyu geri kazanılır.', effect: 'Bakım gideri -%15', mods: { maintenance: 0.85 } },
  { id: 'battery', name: 'Enerji Depolama Bataryası', category: 'altyapi', icon: '🔋', cost: 160_000, level: 7, requires: ['solar'], description: 'Gündüz üretilen güneş enerjisi gece kullanılır.', effect: 'Elektrik -%20', mods: { electricity: 0.8 } },
  { id: 'social_media', name: 'Sosyal Medya Kampanyası', category: 'pazarlama', icon: '📱', cost: 30_000, level: 2, requires: [], description: 'Yerel hedefli reklamlar.', effect: '+%5 trafik, itibar artışı', mods: { traffic: 1.05, reputationPerHour: 0.03 } },
  { id: 'billboard', name: 'Yol Reklam Panosu', category: 'pazarlama', icon: '🪧', cost: 50_000, level: 3, requires: [], description: '2 km önceden "Yakıt & Market" panosu.', effect: '+%10 trafik', mods: { traffic: 1.1 } },
  { id: 'loyalty_card', name: 'Sadakat Kartı Programı', category: 'pazarlama', icon: '🎟️', cost: 50_000, level: 3, requires: [], description: 'Puan biriktiren müdavim müşteriler.', effect: '+%6 trafik, +3 memnuniyet', mods: { traffic: 1.06, satisfaction: 3 } },
  { id: 'mobile_app', name: 'Mobil Uygulama', category: 'pazarlama', icon: '📲', cost: 120_000, level: 6, requires: ['loyalty_card'], description: 'Kampanya ve mobil ödeme uygulaması.', effect: '+%8 trafik, market +%10', mods: { traffic: 1.08, marketSales: 1.1 } },
  { id: 'fleet_deals', name: 'Filo Anlaşmaları', category: 'pazarlama', icon: '🤝', cost: 180_000, level: 7, requires: [], description: 'Nakliye ve servis firmalarıyla anlaşma.', effect: '+%50 ağır vasıta, +%6 trafik', mods: { heavy: 1.5, traffic: 1.06 } },
  { id: 'bulk_contract', name: 'Toptan Alım Sözleşmesi', category: 'pazarlama', icon: '📑', cost: 200_000, level: 8, requires: ['smart_tanks'], description: 'Rafineriyle yıllık hacim anlaşması.', effect: 'Yakıt alış fiyatı -%2,5', mods: { wholesale: 0.975 } },
  { id: 'brand_campaign', name: 'Bölgesel Marka Kampanyası', category: 'pazarlama', icon: '📺', cost: 300_000, level: 9, requires: ['billboard'], description: 'TV ve radyo reklamları.', effect: '+%12 trafik, +2 memnuniyet', mods: { traffic: 1.12, satisfaction: 2 } },
  { id: 'marine_dock', name: 'Tekne Yakıt İskelesi', category: 'hizmet', icon: '⛵', cost: 160_000, level: 4, requires: [], seaside: true, description: 'Denizden gelen tekne ve yatlara yakıt satan iskele. Sadece deniz kenarındaki (sahil / balıkçı) istasyonlarda.', effect: '+420 ₺/saat tekne yakıtı, +%4 trafik', mods: { passive: 420, traffic: 1.04 } },
  { id: 'market_4', name: 'Kafe & Market (Sv.4)', category: 'market', icon: '☕', cost: 320_000, level: 8, requires: ['market_3'], description: 'Oturma alanlı kafe-market.', effect: 'Kapasite ×5, +%80 satış, +itibar' },
];

export const UPGRADE_MAP: Record<UpgradeId, UpgradeConfig> = Object.fromEntries(
  UPGRADES.map((u) => [u.id, u]),
) as Record<UpgradeId, UpgradeConfig>;

export interface QuestConfig {
  id: string;
  title: string;
  description: string;
  reward: number;
  xp: number;
  /** returns progress 0..1 */
  progress: (s: GameState) => number;
  progressLabel: (s: GameState) => string;
}

const pct = (v: number, target: number) => Math.max(0, Math.min(1, v / target));
const fmt = (n: number) => Math.floor(n).toLocaleString('tr-TR');
const dayRevenue = (s: GameState) => Object.values(s.today.income).reduce((a, b) => a + b, 0) - s.today.income.quest;
const fuelOrdersOf = (s: GameState) => s.stats.fuelOrders;
const has = (s: GameState, id: UpgradeId) => !!s.upgrades[id];

export const QUESTS: QuestConfig[] = [
  { id: 'q_first10', title: 'İlk 10 müşteriye hizmet ver', description: 'Pompalarına gelen araçlara yakıt sat.', reward: 5_000, xp: 10, progress: (s) => pct(s.stats.totalCustomers, 10), progressLabel: (s) => `${Math.min(10, s.stats.totalCustomers)} / 10` },
  { id: 'q_rev1000', title: '1.000 TL gelir elde et', description: 'Toplam satış gelirin 1.000 TL’ye ulaşsın.', reward: 2_000, xp: 5, progress: (s) => pct(s.stats.totalRevenue, 1000), progressLabel: (s) => `${fmt(Math.min(1000, s.stats.totalRevenue))} / 1.000 TL` },
  { id: 'q_order', title: 'Tedarikçiden yakıt sipariş et', description: 'Tedarikçiler menüsünden ilk siparişini ver.', reward: 3_000, xp: 5, progress: (s) => pct(fuelOrdersOf(s), 1), progressLabel: (s) => `${Math.min(1, fuelOrdersOf(s))} / 1` },
  { id: 'q_hire', title: 'İlk personelini işe al', description: 'Personel menüsünden bir çalışan işe al.', reward: 3_000, xp: 5, progress: (s) => pct(s.stats.hires, 1), progressLabel: (s) => `${Math.min(1, s.stats.hires)} / 1` },
  { id: 'q_market', title: 'Marketi geliştir', description: 'Geliştirmeler menüsünden marketi 2. seviyeye çıkar.', reward: 10_000, xp: 20, progress: (s) => (has(s, 'market_2') ? 1 : 0), progressLabel: (s) => (has(s, 'market_2') ? 'Tamam' : 'Market Sv.1') },
  { id: 'q_island', title: 'Yeni pompa adası kur', description: 'Pompa kapasiteni 4 pompaya çıkar.', reward: 10_000, xp: 20, progress: (s) => (has(s, 'pump_island_2') ? 1 : 0), progressLabel: (s) => (has(s, 'pump_island_2') ? '4 pompa' : '2 pompa') },
  { id: 'q_wash', title: 'Oto yıkama aç', description: 'Oto yıkama yatırımı yap ve bir yıkamacı işe al.', reward: 20_000, xp: 30, progress: (s) => (has(s, 'car_wash') ? 1 : 0), progressLabel: (s) => (has(s, 'car_wash') ? 'Açık' : 'Kapalı') },
  { id: 'q_day100', title: 'Günlük 100 müşteri kapasitesine ulaş', description: 'Tek bir günde 100 müşteriye hizmet ver.', reward: 30_000, xp: 40, progress: (s) => pct(Math.max(s.today.customers, ...s.history.map((h) => h.customers), 0), 100), progressLabel: (s) => `${Math.max(s.today.customers, ...s.history.map((h) => h.customers), 0)} / 100` },
  { id: 'q_ciro50k', title: '50.000 TL günlük ciro elde et', description: 'Bir günde toplam 50.000 TL satış yap.', reward: 15_000, xp: 30, progress: (s) => pct(Math.max(dayRevenue(s), ...s.history.map((h) => Object.values(h.income).reduce((a, b) => a + b, 0) - h.income.quest), 0), 50_000), progressLabel: (s) => `${fmt(Math.min(50_000, dayRevenue(s)))} / 50.000 TL (bugün)` },
  { id: 'q_service', title: 'Lastik & bakım servisi aç', description: 'Batı arazisini al ve servis atölyesini kur.', reward: 40_000, xp: 40, progress: (s) => (has(s, 'service') ? 1 : 0), progressLabel: (s) => (has(s, 'service') ? 'Açık' : 'Kapalı') },
  { id: 'q_station2', title: 'İkinci istasyonunu aç', description: 'Harita menüsünden ilçende ya da başka bir ilçede boş arsa al ve istasyon kur.', reward: 80_000, xp: 60, progress: (s) => pct(s.stationCount, 2), progressLabel: (s) => `${Math.min(2, s.stationCount)} / 2 istasyon` },
  { id: 'q_sat85', title: 'Müşteri memnuniyetini %85’e çıkar', description: 'Ortalama memnuniyet %85 veya üzeri olsun.', reward: 25_000, xp: 30, progress: (s) => pct(s.satisfaction, 85), progressLabel: (s) => `%${Math.round(s.satisfaction)} / %85` },
  { id: 'q_6pumps', title: '6 pompaya ulaş', description: 'Üçüncü pompa adasını kur.', reward: 50_000, xp: 50, progress: (s) => (has(s, 'pump_island_3') ? 1 : 0), progressLabel: (s) => (has(s, 'pump_island_3') ? '6 pompa' : 'Eksik') },
  { id: 'q_ciro500k', title: '500.000 TL günlük ciro', description: 'Bir günde 500.000 TL satış yap.', reward: 100_000, xp: 80, progress: (s) => pct(dayRevenue(s), 500_000), progressLabel: (s) => `${fmt(Math.min(500_000, dayRevenue(s)))} / 500.000 TL (bugün)` },
  { id: 'q_truckpark', title: 'TIR parkı aç', description: 'Doğu arazisini al ve TIR parkını kur.', reward: 60_000, xp: 60, progress: (s) => (has(s, 'truck_park') ? 1 : 0), progressLabel: (s) => (has(s, 'truck_park') ? 'Açık' : 'Kapalı') },
  { id: 'q_chain', title: '4 istasyonlu zincir kur', description: 'Dört istasyon işlet.', reward: 300_000, xp: 150, progress: (s) => pct(s.stationCount, 4), progressLabel: (s) => `${Math.min(4, s.stationCount)} / 4 istasyon` },
  { id: 'q_million', title: 'Kasada 2.000.000 TL biriktir', description: 'Gerçek bir akaryakıt imparatorluğu.', reward: 250_000, xp: 150, progress: (s) => pct(s.money, 2_000_000), progressLabel: (s) => `${fmt(Math.min(2_000_000, s.money))} / 2.000.000 TL` },
  { id: 'q_buyout', title: 'Bir rakip istasyonu satın al', description: 'Harita menüsünde rakibe ait bir arsa seç ve satın alma teklifi ver.', reward: 150_000, xp: 100, progress: (s) => pct(s.stats.acquisitions ?? 0, 1), progressLabel: (s) => `${Math.min(1, s.stats.acquisitions ?? 0)} / 1` },
  { id: 'q_rank1', title: 'Şirket değerinde 1. sıraya çık', description: 'Rekabet tablosunda tüm rakip zincirleri geç.', reward: 250_000, xp: 150, progress: (s) => (s.standing?.rank === 1 && s.history.length > 0 ? 1 : s.standing ? 1 / s.standing.rank : 0), progressLabel: (s) => `${s.standing?.rank ?? '-'}. sıra` },
  { id: 'q_chain7', title: '7 istasyonlu dev zincir', description: 'Türkiye genelinde 7 istasyon işlet.', reward: 600_000, xp: 250, progress: (s) => pct(s.stationCount, 7), progressLabel: (s) => `${Math.min(7, s.stationCount)} / 7 istasyon` },
];

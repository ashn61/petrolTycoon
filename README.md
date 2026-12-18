# Petrol Station Tycoon

Tarayıcıda çalışan 3D akaryakıt istasyonu yönetim simülasyonu (React + TypeScript + Vite + React Three Fiber + Zustand + Tailwind, PWA).

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # headless simülasyon testi (varsayılan 4 oyun günü; `npx tsx scripts/sim-test.ts 14`)
npm run build      # tip kontrolü + üretim derlemesi + service worker
```

## Mimari
- `src/game/` — saf oyun mantığı (React'ten bağımsız)
  - `config/` denge sabitleri, yükseltmeler, görevler, tedarikçiler
  - `systems/` ekonomi, personel, zaman/gün sonu, hava, görevler — hepsi `(state) => state` saf fonksiyonlar
  - `world/` araç simülasyonu (kuyruk → pompa → market/yıkama → çıkış, servis, tanker teslimatı)
  - `store.ts` merkezi Zustand store, `engine.ts` render'dan bağımsız oyun döngüsü, `save.ts` LocalStorage kayıt + yedek
- `src/scene/` — 3D sahne (prosedürel modeller, gece-gündüz, yağmur, kamera)
- `src/ui/` — HUD ve yönetim panelleri

## Kontroller
Fare/dokunmatik ile kaydır-döndür-yakınlaştır · WASD/oklar kamera · Q/E döndür · Z/X zoom · Boşluk duraklat · `[` `]` hız · 1–8 menüler · Esc kapat · binalara tıklayınca ilgili menü açılır.

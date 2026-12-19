// Guided tour: spotlights one part of the interface at a time and explains what it does.
// Starts automatically on a new game (and once for older saves), replayable from the ? button / Settings.

import { useEffect, useLayoutEffect, useState } from 'react';
import { useGame, type PanelId } from '../game/store';
import { BrandBadge } from './Hud';

interface Step {
  /** data-tour target; none = centred card */
  target?: string;
  /** panel to open while this step is shown */
  panel?: PanelId;
  title: string;
  text: string;
  emoji?: string;
}

const STEPS: Step[] = [
  {
    emoji: '⛽',
    title: 'Hoş geldin patron!',
    text: 'Şehir girişindeki küçük bir benzin istasyonuyla başlıyorsun. Amacın: istasyonu büyütmek, yeni bölgelerde şube açmak ve rakip zincirleri geride bırakmak. Kısa bir turla nelerin nerede olduğunu gösterelim.',
  },
  {
    emoji: '🚗',
    title: 'Müşteriler kendiliğinden gelir',
    text: 'Yoldan geçen araçlar fiyatına, sıranın uzunluğuna ve itibarına bakarak istasyonuna girer. Senin işin; fiyatları, stoğu, personeli ve yatırımları yönetmek. Sahneyi sürükleyerek gezebilir, iki parmakla / tekerlekle yakınlaştırabilir, binalara dokunarak ilgili menüyü açabilirsin.',
  },
  { target: 'money', title: 'Kasa', text: 'Kasandaki para. Yakıt ve market satışları kasaya girer; yakıt alımı, maaşlar ve elektrik çıkar. Kasa 3 gün üst üste ekside kalırsa iflas edersin — dikkat!' },
  { target: 'speed', title: 'Zamanı yönet', text: 'Oyunu duraklatabilir veya 2x–8x hızlandırabilirsin. Bir şeyler ayarlarken durdurmak iyi bir fikir. Her gün sonunda bir rapor çıkar.' },
  { target: 'quest', title: 'Görevler yol gösterir', text: 'Ne yapacağını bilmiyorsan görevi takip et. Her görev para ve tecrübe puanı kazandırır; seviye atladıkça yeni yatırımlar ve bölgeler açılır.' },
  { target: 'nav-istasyon', title: 'İstasyon menüsü', text: 'Yakıt fiyatlarını, pompaları ve istasyonun genel durumunu buradan yönetirsin.' },
  {
    target: 'panel',
    panel: 'istasyon',
    title: 'Fiyat = müşteri',
    text: 'Fiyatın rakibin altındaysa daha çok araç gelir ama litre başı kârın azalır. Yeşil/kırmızı karşılaştırmaya bakarak dengeyi bul. Yakındaki rakip istasyonlar bölgedeki fiyatı belirler.',
  },
  {
    target: 'nav-tedarik',
    panel: 'tedarik',
    title: 'Yakıtın bitmesin',
    text: 'Tankların boşalırsa satış durur. Tedarikçiler menüsünden tanker siparişi ver ya da “Otomatik sipariş”i aç. Tanker birkaç saat içinde gelir.',
  },
  { target: 'nav-personel', panel: 'personel', title: 'Ekibini kur', text: 'Kasiyer ve pompacı işe alırsan sıra kısalır, müşteri kaçmaz ve memnuniyet artar. Temizlikçi istasyonu temiz tutar. Maaşları ve morali takip et.' },
  { target: 'nav-market', title: 'Market', text: 'Yakıt alan müşterilerin bir kısmı markete de uğrar. Ürünleri stokta tut — ek gelir demek.' },
  { target: 'nav-gelistirme', panel: 'gelistirme', title: 'Yatırım yap', text: 'Para biriktikçe yeni pompa adaları, oto yıkama, servis, market büyütme ve onlarca başka yatırım yap. Her yatırım sahnede de görünür.' },
  { target: 'nav-finans', title: 'Finans', text: 'Günlük gelir–gider tablosu ve kredi burada. Büyük bir yatırım için kredi çekebilirsin ama faizi her gün işler.' },
  {
    target: 'nav-harita',
    panel: 'harita',
    title: 'Haritada büyü',
    text: 'Haritada 9 bölge var ve her bölgede tek bir istasyon olabilir. Boş arsaları rakiplerden önce satın al! Rakibe ait bir bölgeyi seçip istasyonunu satın alma teklifi de verebilirsin.',
  },
  {
    target: 'nav-rekabet',
    panel: 'rekabet',
    title: 'Rakiplerle yarış',
    text: '3 rakip zincir de büyümeye çalışıyor: arsa alıyor, indirim kampanyası yapıyor. Sıralama tablosunda şirket değeri ve pazar payını takip et. Hedef: 1. sıra!',
  },
  { target: 'rank', title: 'Sıralaman', text: 'Şu anki sıran her zaman burada. Dokunursan rekabet tablosu açılır.' },
  {
    emoji: '🏁',
    title: 'Hazırsın!',
    text: 'İlk görevin: 10 müşteriye hizmet vermek. Oyunu başlatıyorum. Bu rehberi istediğin zaman Ayarlar’dan (veya ? düğmesinden) tekrar açabilirsin. Bol kazançlar!',
  },
];

/** First visible element with this data-tour id (phone and desktop layouts both exist in the DOM). */
function findTarget(id: string): DOMRect | null {
  for (const el of Array.from(document.querySelectorAll(`[data-tour="${id}"]`))) {
    const r = el.getBoundingClientRect();
    if (r.width > 2 && r.height > 2) return r;
  }
  return null;
}

export function Tutorial() {
  const step = useGame((s) => s.ui.tour);
  const done = useGame((s) => s.company.tutorialDone);
  const start = useGame((s) => s.startTour);
  const setStep = useGame((s) => s.setTourStep);
  const end = useGame((s) => s.endTour);
  const openPanel = useGame((s) => s.openPanel);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [vw, setVw] = useState({ w: window.innerWidth, h: window.innerHeight });

  // first launch: start the tour once the scene had a moment to appear
  useEffect(() => {
    if (done || step != null) return;
    const t = setTimeout(() => start(), 1800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const s = step != null ? STEPS[step] : null;

  // open the step's panel (or close panels for steps that point at the HUD)
  useEffect(() => {
    if (!s) return;
    openPanel(s.panel ?? null);
  }, [s, openPanel]);

  // follow the target (panels animate, the window can resize)
  useLayoutEffect(() => {
    if (!s) return;
    const measure = () => {
      setRect(s.target ? findTarget(s.target) : null);
      setVw({ w: window.innerWidth, h: window.innerHeight });
    };
    measure();
    const id = setInterval(measure, 200);
    window.addEventListener('resize', measure);
    return () => {
      clearInterval(id);
      window.removeEventListener('resize', measure);
    };
  }, [s]);

  useEffect(() => {
    if (step == null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') end();
      if (e.key === 'ArrowRight' || e.key === 'Enter') step < STEPS.length - 1 ? setStep(step + 1) : end();
      if (e.key === 'ArrowLeft' && step > 0) setStep(step - 1);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [step, setStep, end]);

  if (!s || step == null) return null;
  const last = step === STEPS.length - 1;
  const pad = 6;
  const hole = rect && s.target ? { x: rect.left - pad, y: rect.top - pad, w: rect.width + pad * 2, h: rect.height + pad * 2 } : null;

  // card placement: below the target if it is in the upper half, above otherwise; centred without target
  const cardW = Math.min(360, vw.w - 24);
  let cardStyle: React.CSSProperties;
  if (hole) {
    const big = hole.h > vw.h * 0.45; // e.g. an open panel: put the card on top of it
    const left = Math.min(Math.max(12, hole.x + hole.w / 2 - cardW / 2), vw.w - cardW - 12);
    if (big) cardStyle = { left: Math.min(Math.max(12, hole.x + 12), vw.w - cardW - 12), top: Math.max(12, hole.y + 12) };
    else if (hole.y + hole.h / 2 < vw.h / 2) cardStyle = { left, top: hole.y + hole.h + 12 };
    else cardStyle = { left, bottom: vw.h - hole.y + 12 };
  } else cardStyle = { left: (vw.w - cardW) / 2, top: Math.max(16, vw.h * 0.22) };

  return (
    <div className="pointer-events-auto fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label="Oyun rehberi">
      {hole ? (
        <div
          className="pointer-events-none absolute rounded-xl ring-2 ring-amber-400 transition-all duration-200"
          style={{ left: hole.x, top: hole.y, width: hole.w, height: hole.h, boxShadow: '0 0 0 9999px rgba(2,6,23,0.72), 0 0 24px 4px rgba(245,158,11,0.55)' }}
        >
          <span className="absolute inset-0 animate-ping rounded-xl ring-2 ring-amber-400/60" />
        </div>
      ) : (
        <div className="absolute inset-0 bg-slate-950/75" />
      )}
      <div className="glass absolute rounded-2xl border border-amber-500/50 p-4 shadow-2xl" style={{ ...cardStyle, width: cardW }}>
        <div className="flex items-center gap-2">
          {s.emoji ? <span className="text-2xl">{s.emoji}</span> : <BrandBadge size="h-7 w-7" />}
          <h3 className="text-base font-extrabold text-amber-300">{s.title}</h3>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-slate-200">{s.text}</p>
        <div className="mt-3 flex items-center gap-1">
          {STEPS.map((_, i) => (
            <span key={i} className={`h-1.5 rounded-full transition-all ${i === step ? 'w-5 bg-amber-400' : i < step ? 'w-1.5 bg-amber-700' : 'w-1.5 bg-slate-600'}`} />
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <button type="button" onClick={end} className="text-xs text-slate-400 underline-offset-2 hover:text-slate-200 hover:underline">
            {last ? '' : 'Rehberi geç'}
          </button>
          <div className="flex gap-2">
            {step > 0 && (
              <button type="button" onClick={() => setStep(step - 1)} className="rounded-lg bg-slate-700 px-3 py-1.5 text-sm font-semibold hover:bg-slate-600">
                Geri
              </button>
            )}
            <button
              type="button"
              onClick={() => (last ? end() : setStep(step + 1))}
              className="rounded-lg bg-gradient-to-b from-amber-400 to-amber-600 px-4 py-1.5 text-sm font-bold text-slate-950 shadow"
            >
              {last ? 'Oyna!' : `İleri (${step + 1}/${STEPS.length})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

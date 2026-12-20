// Guided tour: spotlights one part of the interface at a time and explains what it does.
// Starts automatically on a new game (and once for older saves), replayable from the ? button / Settings.

import { useEffect, useLayoutEffect, useState } from 'react';
import { useGame, type PanelId } from '../game/store';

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
    title: 'Hoş geldin patron!',
    text: 'Ben Selin, yeni sekreterin. Seçtiğin ilçede küçük bir benzin istasyonuyla başlıyorsun. Amacın: istasyonu büyütmek, Türkiye’nin dört bir yanında şube açmak ve rakip zincirleri geride bırakmak. Seninle kısa bir tur yapıp nelerin nerede olduğunu göstereyim.',
  },
  {
    title: 'Müşteriler kendiliğinden gelir',
    text: 'Yoldan geçen araçlar fiyatına, sıranın uzunluğuna ve itibarına bakarak istasyonuna girer. Senin işin; fiyatları, stoğu, personeli ve yatırımları yönetmek. Sahneyi sürükleyerek gezebilir, iki parmakla / tekerlekle yakınlaştırabilir, binalara dokunarak ilgili menüyü açabilirsin.',
  },
  { target: 'money', title: 'Kasa', text: 'Kasandaki para. Yakıt ve market satışları kasaya girer; yakıt alımı, maaşlar ve elektrik çıkar. Kasa 3 gün üst üste ekside kalırsa iflas edersin — dikkat!' },
  { target: 'speed', title: 'Zamanı yönet', text: 'Oyunu duraklatabilir veya 2x–8x hızlandırabilirsin. Bir şeyler ayarlarken durdurmak iyi bir fikir. Her gün sonunda bir rapor çıkar.' },
  { target: 'quest', title: 'Görevler yol gösterir', text: 'Ne yapacağını bilmiyorsan görevi takip et. Her görev para ve tecrübe puanı kazandırır; seviye atladıkça yeni yatırımlar ve daha değerli arsalar açılır.' },
  { target: 'nav-istasyon', title: 'İstasyon menüsü', text: 'Yakıt fiyatlarını, pompaları ve istasyonun genel durumunu buradan yönetirsin.' },
  {
    target: 'panel',
    panel: 'istasyon',
    title: 'Fiyat = müşteri',
    text: 'Fiyatın rakibin altındaysa daha çok araç gelir ama litre başı kârın azalır. Yeşil/kırmızı karşılaştırmaya bakarak dengeyi bul. Aynı yol üzerindeki komşu rakip istasyonlar fiyatı belirler.',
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
    text: 'Her ilçede 20 istasyon arsası var; bazıları rakiplerin. Boş arsaları rakiplerden önce al, rakip istasyonlara teklif ver. “Türkiye” sekmesinden 81 ilin 973 ilçesinin hepsinde şube açabilirsin.',
  },
  {
    target: 'nav-rekabet',
    panel: 'rekabet',
    title: 'Rakiplerle yarış',
    text: '6 rakip zincir de senin ilçelerinde büyümeye çalışıyor: arsa alıyor, indirim kampanyası yapıyor. Sıralama tablosunda şirket değeri ve pazar payını takip et. Hedef: 1. sıra!',
  },
  { target: 'rank', title: 'Sıralaman', text: 'Şu anki sıran her zaman burada. Dokunursan rekabet tablosu açılır.' },
  {
    title: 'Hazırsın!',
    text: 'İlk görevin: 10 müşteriye hizmet vermek. Oyunu başlatıyorum. Bana ihtiyacın olursa Ayarlar’dan veya ? düğmesinden çağırman yeterli. Bol kazançlar patron!',
  },
];

/** Selin, the station's secretary who guides the player (original vector illustration). */
export function Secretary({ className = '', talking = false }: { className?: string; talking?: boolean }) {
  return (
    <svg viewBox="0 0 120 140" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sec-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fbbf24" />
          <stop offset="1" stopColor="#d97706" />
        </linearGradient>
        <clipPath id="sec-clip">
          <rect x="0" y="0" width="120" height="140" rx="22" />
        </clipPath>
      </defs>
      <g clipPath="url(#sec-clip)">
        <rect width="120" height="140" fill="url(#sec-bg)" />
        {/* hair, back */}
        <path d="M27 62c-4-30 12-46 33-46s37 15 33 46c-1 14 4 30 9 40H19c5-10 9-26 8-40z" fill="#3b2314" />
        {/* body: navy blazer, white blouse */}
        <path d="M14 140c2-26 18-38 46-38s44 12 46 38z" fill="#1e3a8a" />
        <path d="M48 104l12 22 12-22c-4-2-8-3-12-3s-8 1-12 3z" fill="#f8fafc" />
        <path d="M48 104l12 22-8 14-10-30zM72 104l-12 22 8 14 10-30z" fill="#172554" />
        <circle cx="60" cy="118" r="2.2" fill="#fbbf24" />
        {/* name badge */}
        <rect x="78" y="118" width="16" height="8" rx="1.5" fill="#f8fafc" />
        <rect x="80" y="121" width="12" height="2" rx="1" fill="#f59e0b" />
        {/* neck & face */}
        <rect x="53" y="86" width="14" height="18" rx="6" fill="#e9b48f" />
        <ellipse cx="60" cy="64" rx="23" ry="27" fill="#f2c4a0" />
        {/* earrings */}
        <circle cx="37.5" cy="72" r="2.2" fill="#fde68a" />
        <circle cx="82.5" cy="72" r="2.2" fill="#fde68a" />
        {/* fringe */}
        <path d="M36 58c2-20 14-29 26-29 13 0 24 9 23 27-8-2-17-8-22-16-6 10-15 16-27 18z" fill="#4a2c1a" />
        {/* eyes, brows */}
        <path d="M45 58q5-3 10 0M65 58q5-3 10 0" stroke="#3b2314" strokeWidth="2" fill="none" strokeLinecap="round" />
        <ellipse cx="50" cy="65" rx="2.6" ry="3.2" fill="#1f2937" />
        <ellipse cx="70" cy="65" rx="2.6" ry="3.2" fill="#1f2937" />
        <circle cx="51" cy="64" r=".9" fill="#fff" />
        <circle cx="71" cy="64" r=".9" fill="#fff" />
        <path d="M46.5 62.5l-2-1.5M73.5 62.5l2-1.5" stroke="#1f2937" strokeWidth="1.3" strokeLinecap="round" />
        {/* cheeks, nose, mouth */}
        <ellipse cx="44" cy="75" rx="4" ry="2.4" fill="#f43f5e" opacity=".25" />
        <ellipse cx="76" cy="75" rx="4" ry="2.4" fill="#f43f5e" opacity=".25" />
        <path d="M60 68q-1.5 5 1 6" stroke="#c98b6a" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        {talking ? (
          <ellipse cx="60" cy="80.5" rx="4.5" ry="3" fill="#9f1239">
            <animate attributeName="ry" values="3;1.2;3" dur=".45s" repeatCount="3" />
          </ellipse>
        ) : (
          <path d="M53.5 79q6.5 5 13 0" stroke="#be123c" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        )}
        {/* headset */}
        <path d="M35 62c0-22 11-34 25-34s25 12 25 34" stroke="#334155" strokeWidth="3" fill="none" />
        <rect x="31" y="58" width="7" height="13" rx="3" fill="#334155" />
        <path d="M35 70q2 12 15 12" stroke="#334155" strokeWidth="2" fill="none" />
        <circle cx="51" cy="82" r="2.2" fill="#334155" />
      </g>
    </svg>
  );
}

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
  const setupDone = useGame((s) => s.company.setupDone);
  useEffect(() => {
    // only once a district was picked on the start screen
    if (done || !setupDone || useGame.getState().ui.tour != null) return;
    const t = setTimeout(() => start(), 1800);
    return () => clearTimeout(t);
  }, [done, setupDone, start]);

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
  const cardW = Math.min(400, vw.w - 24);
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
        <div className="flex gap-3">
          <div className="shrink-0 text-center">
            <Secretary key={step} talking className={`${hole ? 'h-16 w-14' : 'h-24 w-20'} rounded-2xl shadow-lg ring-2 ring-amber-400/60`} />
            <div className="mt-1 text-[10px] font-bold leading-tight text-amber-300">Selin</div>
            <div className="text-[9px] leading-tight text-slate-400">Sekreter</div>
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-extrabold text-amber-300">{s.emoji ? `${s.emoji} ` : ''}{s.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-200">{s.text}</p>
          </div>
        </div>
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

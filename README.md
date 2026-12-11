# SpeakUp AI — frontend

React 19 · TypeScript · Vite · react-router · i18next · zustand. Dizayn: brendning “wine/cream” uslubi, Source Serif 4 + Inter (kirill alifbosi bilan).

## Buyruqlar

| Buyruq | Vazifasi |
| --- | --- |
| `npm run dev` | Dev server, `http://localhost:5180`; `/api` va `/ws` Django’ga proksi qilinadi |
| `npm run build` | Tip tekshiruvi + production build (`dist/`) |
| `npm run preview` | Build’ni lokal ko‘rish |
| `npm run test` | Vitest: xavfsizlik qoidalari, SRS, tarjimalar to‘liqligi va tillar aralashmasligi |
| `npm run typecheck` | Faqat TypeScript tekshiruvi |

## Muhit o‘zgaruvchilari (`.env`)

| O‘zgaruvchi | Standart | Ma’nosi |
| --- | --- | --- |
| `VITE_API_MODE` | `live` | `live` — Django backend (DRF + Channels); `mock` — backendsiz demo |
| `VITE_API_BASE` | `/api/v1` | REST prefiksi (TZ §17) |
| `VITE_WS_BASE` | `/ws` | WebSocket prefiksi (`/ws/match/`, `/ws/ai-tutor/`) |
| `VITE_BACKEND_ORIGIN` | `http://127.0.0.1:8010` | Dev proksi manzili |

## Tuzilma

```
src/
├── api/            contract.ts (barcha metodlar), types.ts (TZ §16 modeli),
│                   http.ts (Django adapteri), mock/ (demo backend)
├── i18n/           uz / ru / en tarjimalari (har biri en.ts ga tiplangan)
├── data/           o‘quv kontent: darslar, daraja testi, ssenariylar, qo‘llanmalar
├── lib/            xavfsizlik qoidalari, matn tahlili, SRS, audio, savollar banki
├── store/          sessiya, sozlamalar, o‘quvchi progressi (zustand + localStorage)
├── components/     UI to‘plami, layout, Recorder
└── features/       sahifalar (auth, onboarding, home, lessons, tutor, live, exams, staff…)
public/data         savollar banki JSON (IELTS 660 + CEFR 660), rasmiy namunalar
public/media        audio, rasmlar, grafiklar
```

## Tillar qoidasi

- Interfeys tili bitta: tanlangan til butun interfeysga qo‘llanadi (`O‘zbekcha`, `Русский`, `English`). Fallback til yo‘q — tarjima yetishmasa TypeScript build’ni to‘xtatadi.
- Ingliz tilida qoladiganlar faqat **o‘quv kontenti**: mashq savollari, javob variantlari, matnlar, audio transkriptlari, AI suhbatdoshning inglizcha replikalari, namuna javoblar. Ular `lang="en"` bilan belgilangan.
- Dars tushuntirishlari, izohlar, xato tahlillari va AI tizim xabarlari interfeys tilida.
- `src/__tests__/i18n.test.ts` kalitlar bir xilligini, placeholder’larni, o‘zbek/ingliz matnda kirill yo‘qligini va tarjima qilinmay qolgan gaplarni tekshiradi.

## Demo rejim haqida

- Kirish: telefon yoki email, bir martalik kod ekranda ko‘rsatiladi.
- Yosh tekshiruvi, to‘lov, moderatsiya, AI baholash va suhbatdosh topish simulyatsiya qilinadi va ekranda “Demo rejim” deb belgilangan.
- AI baholar demo rejimda oddiy matn tahliliga asoslangan va doim diapazon + ishonch + “rasmiy emas” belgisi bilan chiqadi (BR-08).
- Sozlamalar → “Demo vositalari” orqali moderator/metodist/admin rolini yoqib, jamoa sahifalarini ko‘rish mumkin.
- Mikrofon va nutqni tanish Chrome/Edge’da ishlaydi (HTTPS yoki localhost kerak).

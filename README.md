# Ta’limIjro — frontend

Maktab boshqaruv platformasining React 18 + Vite frontend qismi. Interfeys
**to‘liq real backend API** bilan ishlaydi: demo/statik ma’lumot yo‘q.

- Backend: `C:\Users\msi\edutask-hub\backend` (FastAPI + SQLAlchemy)
- API shartnomasi: `edutask-hub/API.md` va `http://127.0.0.1:8000/docs`

## Ishga tushirish

Talablar: Node.js 18+ (tavsiya: 20+) va ishlab turgan backend.

```bash
npm install
npm run dev
```

Dev server: <http://127.0.0.1:5173/talimijro/>

Backend manzilini o‘zgartirish uchun `.env.local` yarating:

```bash
VITE_API_URL=http://127.0.0.1:8000/api/v1
```

Agar boshqa domenga (masalan, Vercel yoki lokal root) joylashtirsangiz,
`vite.config.js` dagi `base` ni `"/"` ga o‘zgartiring.

## Build

```bash
npm run build
npm run preview
```

`dist/` papkasi GitHub Pages’ga `.github/workflows/deploy.yml` orqali
chiqariladi.

## Kirish va rollar

Ro‘yxatdan o‘tish yo‘q. Hisoblar maktab administratori tomonidan yaratiladi
(`POST /users`). Tizimga **email + parol** bilan kiriladi
(`POST /auth/login`). Login natijasiga qarab menyu va amallar roliga mos
ravishda cheklanadi:

| Rol | Imkoniyatlar |
| --- | --- |
| `superadmin` | Barcha tashkilotlar, barcha amallar |
| `admin` | Maktab bo‘yicha boshqaruv: xodimlar, topshiriqlar, hujjatlar, hisobotlar |
| `manager` | O‘z bo‘limi doirasida topshiriq berish, reja va hisobotlar |
| `executor` | O‘ziga biriktirilgan topshiriqlarni bajarish va tasdiqlashga yuborish |

JWT access/refresh tokenlari `localStorage`da saqlanadi. Access token muddati
tugasa, so‘rov avtomatik `/auth/refresh` orqali yangilanadi; refresh ham
muddati tugagan bo‘lsa, foydalanuvchi login sahifasiga qaytariladi.

## Sahifalar

- **Bosh sahifa** — KPI kartalari, so‘nggi topshiriqlar, kechikkanlar,
  bildirishnomalar va tashkilot ko‘rsatkichlari.
- **Topshiriqlar** — qidiruv, holat/muhimlik/menga biriktirilgan filtrlari,
  yaratish/tahrirlash, status o‘tishlari, izohlar, tarix va **eslatma vaqti**.
- **Rejalar** — yillik rejalar, oylik reja generatsiyasi va bandlar holati.
- **Hujjatlar** — shablon yoki erkin matn asosida hujjat yaratish, ko‘rish,
  DOCX/PDF eksport (export service yoqilgan bo‘lsa).
- **Jamoa** — xodimlar ro‘yxati; admin yangi xodim yaratadi va bloklaydi.
- **Hisobotlar** — umumiy ko‘rsatkichlar, xodimlar ijrosi, bo‘limlar kesimi,
  kechikkan topshiriqlar va oylik hisobot hujjatini yaratish.
- **Bildirishnomalar** — o‘qilmagan filtri, o‘qish/o‘chirish, topshiriqqa o‘tish
  va ovozni sinash.
- **Sozlamalar** — profil, parol, tashkilot ma’lumotlari va ovozli eslatmalar.

## Hujjatlar eksporti (DOCX/PDF)

Frontend eksportni backend orqali bajaradi (`POST /documents/{id}/export` va
`GET /documents/{id}/download`). Render uchun alohida Node xizmati kerak:

```bash
cd C:\Users\msi\edutask-hub\export-service
npm start          # http://127.0.0.1:4200
```

Backend `.env` da `EXPORT_SERVICE_URL` shu manzilga qaragan bo‘lishi kerak
(default `http://127.0.0.1:4200`). Xizmat ishlamasa, hujjat yaratish va ko‘rish
ishlayveradi, faqat DOCX/PDF tugmalari xato qaytaradi.

## Ovozli eslatmalar

1. Topshiriq yaratishda **“Eslatma vaqti”** (`datetime-local`) tanlanadi.
2. Frontend uni UTC ISO-8601 ko‘rinishida `reminder_at` sifatida yuboradi.
3. Backend scheduler har daqiqada `reminder_at <= now` topshiriqlarni tekshiradi
   va `task_reminder` bildirishnomasini yaratadi.
4. Frontend har 10 sekundda bildirishnomalarni so‘raydi; yangi eslatma kelganda:
   - Web Audio API orqali qo‘ng‘iroq ovozi chalinadi;
   - `speechSynthesis` orqali matn o‘zbek tilida o‘qiladi;
   - ekranda toast va bildirishnomalar sahifasida yozuv paydo bo‘ladi.

Brauzerlar ovozni faqat foydalanuvchi harakatidan keyin ijro etadi, shuning
sabab `AudioContext` login tugmasi bosilganda “unlocked” qilinadi. Ovozni
**Sozlamalar → Ovozli eslatmalar** bo‘limida o‘chirish yoki sinash mumkin.

## Mobil moslashuv

- 700px dan kichik ekranlarda yon menyu drawer bo‘lib ochiladi (scrim bilan).
- Jadval va ro‘yxatlar gorizontal scroll qiladi.
- Login sahifasi bir ustunga o‘tadi.
- Barcha sahifa va modallar 360–390px kenglikda ishlaydi.

## Tuzilma

```
talimijro/
├─ src/
│  ├─ api.js             # JWT client, avtomatik refresh, fayl yuklab olish
│  ├─ auth.jsx           # AuthProvider / useAuth
│  ├─ notifications.jsx  # polling, toast, ovoz, NotificationToasts
│  ├─ sound.js           # Web Audio chime + speechSynthesis
│  ├─ hooks.js           # useApi, useDebounced, useBodyLock, useHashPage
│  ├─ utils.js           # status/rol meta, sana formatlash, task ochish
│  ├─ components/        # Icon, ui, TaskRow, NotificationRow
│  ├─ pages/             # Login, Dashboard, Tasks, Plans, Documents,
│  │                     # Team, Reports, Notifications, Settings
│  ├─ App.jsx            # layout, rolga mos nav, hash-routing, mobil drawer
│  ├─ main.jsx           # providerlar + styles.css
│  └─ styles.css         # dizayn tokenlari va mobil moslashuv
├─ index.html
├─ vite.config.js
└─ .github/workflows/deploy.yml
```

## Hash-routing

Har bir sahifa alohida havola: `#dashboard`, `#tasks`, `#plans`, `#documents`,
`#team`, `#reports`, `#notifications`, `#settings`. Brauzerning “orqaga”
tugmasi ishlaydi. Noma’lum hash `#dashboard` ga qaytariladi.

## Mahalliy demo ma’lumot (ixtiyoriy)

Backendni sinash uchun demo seed mavjud (faqat lokal baza uchun):

```bash
cd C:\Users\msi\edutask-hub\backend
.\.venv\Scripts\python.exe -m scripts.seed_demo
```

Seed hisoblari `scripts/seed_demo.py` / `app/services/seed.py` da ko‘rsatilgan.
Frontendda hech qanday demo ma’lumot yoki demo hisob tugmasi yo‘q — barchasi
API’dan olinadi.

## Joylashtirish (GitHub Pages)

Sayt: <https://shukurov2009.github.io/talimijro-frontend/>

API manzili `config.js` da turadi va **build qilmasdan** o'zgartiriladi:

```js
window.__TALIMIJRO_CONFIG__ = {
  apiUrl: "https://edutask-api.onrender.com/api/v1",
};
```

`config.js` lokalda `http://127.0.0.1:8010/api/v1`, tashqi domenda esa yuqoridagi
manzilni ishlatadi. Yangi build:

```bash
$env:VITE_BASE="/talimijro-frontend/"; npm run build
```

`dist/` ichidagi fayllar `gh-pages` branchiga push qilinadi. Buni
`edutask-hub/tools/start_live.ps1` avtomatik bajaradi.

# Arxitektura

## Asosiy tamoyillar

1. **Sahifalar ma’lumotni faqat servislardan oladi.** `modules/*` hech qachon `data/demo`
   ni to‘g‘ridan-to‘g‘ri import qilmaydi. Server tayyor bo‘lganda faqat `services/*`
   ichidagi funksiyalar `apiRequest(...)` bilan almashtiriladi.
2. **Har bir javobda manba ko‘rsatiladi.** Servislar `Sourced<T> = { data, origin }`
   qaytaradi: `syllabus` | `demo` | `server`. Interfeys `demo` bo‘lsa DEMO yorlig‘ini ko‘rsatadi.
3. **Ishlamaydigan funksiya ishlayotgandek ko‘rsatilmaydi.** `appConfig.features` bayroqlari,
   o‘chirilgan tugmalar va `StageNotice` komponenti orqali.
4. **Topshirilmagan ish = “ma’lumot yetarli emas”, 0% emas.** `MasteryLevel` turida
   `insufficient_data` holati; grafiklarda shtrixlangan katak.
5. **Kuzatuv ≠ gipoteza.** `Insight.kind`: `observation` | `hypothesis` | `recommendation`.

## Ma’lumotlar modeli (`src/models/index.ts`)

```
Organization ─┬─ Subject ── SubjectPart ── Topic ── Concept ── Skill
              │                                       │
              │                              Question ── AnswerOption ── ErrorType
              │
              └─ Learner (status: pending | approved | rejected | blocked)
                    │
                 Attempt ── ResponseRecord (javob, to‘g‘riligi, xato turi, ishonch 1–5, vaqt)
                    │
                 Activity (diagnostic_test | game | survey)
```

Global identifikatorlar: `organization_id`, `subject_id`, `topic_id`, `concept_id`,
`learner_id`, `activity_id`, `attempt_id` — markaziy ko‘p fanli platforma uchun.

## API kontrakti (`src/services/api/endpoints.ts`)

Versiyalangan: `/api/v1/...`. Har bir so‘rovda `X-Organization-Id` va `X-Subject-Id`.
Hozir `appConfig.api.enabled = false` — so‘rov yuborilsa aniq `ApiNotConnectedError` chiqadi.

## Autentifikatsiya (`src/services/auth/`)

`AuthProvider` interfeysi: `signIn`, `register`, `signOut`, `getSession`.
Hozir `demoAuthProvider` — haqiqiy kirish yo‘q, faqat “demo ko‘rish rejimi”.
3-bosqichda `ServerAuthProvider` (login-parol, server sessiyasi/cookie) yoziladi va
`AuthProviderRoot` ga beriladi. Tashqi AI akkauntlariga bog‘liq kirish ishlatilmaydi.

## Keyingi bosqichlarda qayerga nima qo‘shiladi

| Bosqich | Joy |
|---|---|
| 2 — materiallar | `data/subject.ts` → `conceptIds`, yangi `services/materials.service.ts`, `TopicDetailPage` slotlari |
| 3 — auth | `services/auth/server-auth.provider.ts`, `DashboardLayout` darvozasi → `/kirish` ga yo‘naltirish |
| 4 — testlar | `modules/tests/engine/`, `Question`/`ErrorType` ma’lumotlari |
| 5, 8 — o‘yinlar | `modules/games/engines/<turi>/`, `GameDetailPage` dagi “O‘yin maydoni” |
| 6 — saqlash | Server + DB; `activities` endpointlari |
| 7 — analitika | `analytics.service.ts` → server hisob-kitoblari |
| 9 — markaziy | `federation/export` endpointi |

## Uch til (o‘zbekcha, ruscha, inglizcha)

- Kod va baza o‘zbekcha qoladi: `tr('Matn')` o‘zbekcha matnning o‘zi bo‘yicha tarjimani topadi, topilmasa
  o‘zbekchasini ko‘rsatadi. Yangi matn qo‘shilsa, `tr()` ga o‘raladi va `src/i18n/locales/{ru,en}/` ga yoziladi.
  `npm run i18n:check` tarjimasi yo‘q matnlarni topadi.
- Savol, slayd, ma’ruza va keys yechimlarining tarjimasi bazada: `econ_translations` jadvali va `econ_translate`
  funksiyasi (`docs/translations.sql`). Ular ochiq omborga yozilmaydi, chunki sayt manba kodi hammaga ko‘rinadi.
- Savol uchala tilda ham bitta savol: natija va tahlil o‘zbekcha manba bo‘yicha saqlanadi.
- Savol yoki slayd matni o‘zgarsa, tarjimasi ham yangilanishi kerak; ungacha o‘zgargan joy o‘zbekcha ko‘rinadi.
- `.pptx` fayl brauzerda tarjima qilinadi (`src/i18n/pptx.ts`), asl fayl o‘zgarmaydi.
- Tarjima ramkaga sig‘masa, shrift o‘lchab kichraytiriladi (`src/i18n/textFit.ts`); muqovalar ham shunday (`src/i18n/cover.ts`).
- Ma’ruza chizmalari rasm bo‘lib qoladi: `LectureFigure.tsx` so‘zlarni ustidan yozadi. Joylashuvi `figureLayout.json` da,
  so‘zlari bazada (`chizma <nom>` kaliti). Chizma almashsa, ikkalasi ham yangilanadi; ungacha asl rasm ko‘rinadi.
- Fayllar `src/services/download.ts` orqali olinadi: ulanish qotib qolsa, yopilib to‘xtagan joyidan davom etadi.

## Jonli darsdagi umumiy test

- Baza: `docs/live-lesson.sql`, so‘ng `docs/lesson-test.sql`. Hamma amal `econ_lesson_test` funksiyasi orqali, jadvallar yopiq.
- Test ochilsa, `econ_live_lesson` ning `ping` javobidagi `test` talabani jonli dars sahifasiga olib keladi; savollar
  serverdagi `starts_at` vaqtida hammaga birga ochiladi. Bir vaqtda bitta mashg‘ulot: testdan oldingi o‘yin qayta chaqirilmaydi.
- Savol raqami hammada bir xil, variantlar tartibi har talabada boshqacha. Kalit faqat test yopilgach, faqat o‘qituvchiga beriladi.
- Tahlildagi izoh `econ_test_explanations` jadvalidan olinadi. Izohi yozilmagan savolda faqat to‘g‘ri javob chiqadi.
- Baho saqlanmaydi, `econ_lesson_scores` uni javoblardan hisoblaydi (sillabus: 90, 70, 60%). `econ_lesson_grades` da faqat
  o‘qituvchi o‘zgartirgan baholar turadi. Talaba javob bermagan mashg‘ulot hisobga kirmaydi.
- Test ketayotganda reyting faqat o‘qituvchiga beriladi (doska). Unda faqat qabul qilingan (`locked`) javoblar sanaladi: talaba
  boshqa savolga o‘tsa, javob qotadi. Aks holda javobni almashtirib, ballga qarab to‘g‘risini topish mumkin bo‘lardi.
- Saytdan chiqish (`useAwayRule.ts`): 3 soniyadan uzoq chiqib qaytish sanaladi (`econ_lesson_takers.away_count`, faqat oshadi).
  Birinchisida ogohlantirish, ikkinchisidan keyin test davom etadi, lekin reyting va bahoda natija 0, haqiqiysi qavsda.
  Brauzer ekran qulflanishi yoki qo‘ng‘iroqni saytdan chiqishdan ajrata olmaydi; o‘qituvchi bahoni o‘zgartira oladi.
- Har javob savol (`ref`) va mavzu bilan saqlanadi: keyingi analitika shu jadvallardan oladi. Mavzu ochilishiga ta’sir qilmaydi.

## O‘quv materiallari (v0.3.0 dan)

- Fayllar: `public/materials/<topic_id>/<turkum>/` (hozir faqat `taqdimotlar`).
- `scripts/build-materials-manifest.mjs` build oldidan `src/data/generated/materials.manifest.json` ni yaratadi
  (git’da saqlanmaydi). Yangi turkum qo‘shish — skriptdagi `CATEGORIES` va `MaterialCategoryId` ga yozish.
- `services/materials.service.ts` — ro‘yxat, yuklab olish/ko‘rish manzillari, GitHub yuklash havolalari.
  Server paydo bo‘lganda faqat shu servis ichi o‘zgaradi (`origin: 'repository'` → `'server'`).
- Yuklash: GitHub veb-interfeysi orqali (statik hostingda server yo‘q). 3-bosqichda admin paneldan
  to‘g‘ridan-to‘g‘ri yuklash server API orqali qo‘shiladi.

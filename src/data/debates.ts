/** O‘qituvchi bir bosishda ochadigan tayyor debat mavzulari. */
export interface DebatePreset {
  topic: number;
  title: string;
  question: string;
  options: [string, string];
}

export const debatePresets: DebatePreset[] = [
  {
    topic: 13,
    title: 'YaIM va farovonlik',
    question: 'Real YaIM o‘sishi aholi farovonligi oshganini isbotlaydimi?',
    options: [
      'Ha, real YaIM o‘sishi farovonlik oshganining asosiy dalili',
      'Yo‘q, YaIM ekologiya, bo‘sh vaqt va daromadlar taqsimotini ko‘rsatmaydi',
    ],
  },
  {
    topic: 13,
    title: 'Xufyona iqtisodiyot',
    question: 'Ro‘yxatdan o‘tmagan (norasmiy) faoliyatni qisqartirishning qaysi yo‘li samaraliroq?',
    options: [
      'Nazorat va jarimalarni kuchaytirish',
      'Soliq yukini yengillashtirib, rasmiy ishlashni foydali qilish',
    ],
  },
  {
    topic: 13,
    title: 'Manfiy sof eksport',
    question: 'Ichki xarajatlar (C + I + G) YaIMdan katta bo‘lib, farq import hisobiga qoplanishi iqtisodiyot uchun xavflimi?',
    options: [
      'Ha, xavfli: import ustunligi tashqi qaramlik va qarzni oshiradi',
      'Yo‘q, import uskuna va texnologiya olib kelsa, kelajakdagi o‘sishga xizmat qiladi',
    ],
  },
  {
    topic: 14,
    title: 'Ish haqi oshsa',
    question: 'Hukumat barcha ish haqlarini birdaniga 30% oshirsa, odamlar boyroq yashaydimi?',
    options: [
      'Ha, xarid ko‘payadi, ishlab chiqarish va ish o‘rinlari ham o‘sadi',
      'Yo‘q, ishlab chiqarish ulgurmasa, narxlar oshib, foydani yeb qo‘yadi',
    ],
  },
  {
    topic: 14,
    title: 'Energiya tariflari',
    question: 'Elektr va gaz tariflarini oshirish iqtisodiyot uchun to‘g‘ri qadammi?',
    options: [
      'Ha, isrof kamayadi, energetikaga investitsiya keladi',
      'Yo‘q, tannarx va narxlar oshib, yalpi taklif qisqaradi',
    ],
  },
  {
    topic: 14,
    title: 'Pul o‘tkazmalari',
    question: 'Xorijdan kelayotgan pul o‘tkazmalarining ko‘payishi iqtisodiyotga ko‘proq foydami?',
    options: [
      'Ha, oilalar daromadi va talab oshib, biznes jonlanadi',
      'Yo‘q, talab ishlab chiqarishdan tez o‘ssa, narxlar ko‘tariladi',
    ],
  },
  {
    topic: 15,
    title: 'Birinchi maosh',
    question: 'Birinchi maoshini olgan yosh mutaxassis uchun nima to‘g‘riroq?',
    options: [
      'Avval jamg‘arish: har oy kamida 20% ni chetga qo‘yish',
      'Avval o‘ziga sarflash: sog‘liq, o‘qish va tajribaga pul ayamaslik',
    ],
  },
  {
    topic: 15,
    title: 'Katta to‘y yoki biznes',
    question: 'Oila yig‘gan pulini katta to‘yga sarflashi yoki bolasiga biznes ochib berishi kerakmi?',
    options: [
      'To‘y: u ko‘plab sohalarga daromad beradi va oilaviy qadriyat',
      'Biznes: investitsiya kelajakda daromad va ish o‘rni yaratadi',
    ],
  },
  {
    topic: 15,
    title: 'Tejamkorlik paradoksi',
    question: 'Inqiroz kutilayotganda hamma pulini tejay boshlasa, bu mamlakatga foydalimi?',
    options: [
      'Ha, jamg‘arma investitsiya manbayi va qiyin kunga zaxira',
      'Yo‘q, sotuv va daromad kamayib, inqiroz chuqurlashadi',
    ],
  },
  {
    topic: 16,
    title: 'O‘sishning narxi',
    question: 'Havoni ifloslantirsa ham, ko‘p ish o‘rni beradigan yangi zavod qurish kerakmi?',
    options: [
      'Ha, hozir ish o‘rni va daromad muhimroq, ekologiyani keyin tiklash mumkin',
      'Yo‘q, sog‘liq va tabiiy boylikka zarar o‘sishdan olinadigan foydadan qimmat',
    ],
  },
  {
    topic: 16,
    title: 'Oltinmi yoki bilim',
    question: 'O‘zbekiston kelajagi uchun qaysi boylik muhimroq?',
    options: [
      'Tabiiy boylik: oltin, gaz va yer tez daromad keltiradi',
      'Inson kapitali: bilim va malaka tugamaydi va o‘sib boradi',
    ],
  },
  {
    topic: 16,
    title: 'Sun’iy intellekt',
    question: 'Sun’iy intellekt va robotlar iqtisodiy o‘sish uchun imkoniyatmi yoki ish o‘rinlariga tahdidmi?',
    options: [
      'Imkoniyat: unumdorlik oshib, yangi kasblar paydo bo‘ladi',
      'Tahdid: ko‘p odam ishsiz qolib, tengsizlik kuchayadi',
    ],
  },
  {
    topic: 17,
    title: 'Mahalliy yoki import',
    question: 'Mahalliy avtomobil va maishiy texnikani import boji bilan himoya qilish kerakmi?',
    options: [
      'Ha, ish o‘rinlari saqlanadi va milliy sanoat kuchayadi',
      'Yo‘q, raqobatsiz narx yuqori, sifat past bo‘lib qoladi',
    ],
  },
  {
    topic: 17,
    title: 'Poytaxt yoki viloyat',
    question: 'Davlat investitsiyasini qayerga ko‘proq yo‘naltirish kerak?',
    options: [
      'Kuchli shaharlarga: u yerda qaytim tez va katta',
      'Ortda qolgan hududlarga: hududiy mutanosiblik va migratsiya kamayadi',
    ],
  },
  {
    topic: 17,
    title: 'Paxta yoki ko‘ylak',
    question: 'Fermer paxta o‘rniga eksportbop meva-sabzavot ekishni o‘zi tanlashi kerakmi?',
    options: [
      'Ha, bozor signali yerdan samaraliroq foydalanishga olib keladi',
      'Yo‘q, to‘qimachilik xomashyosiz qolib, tarmoqlararo mutanosiblik buziladi',
    ],
  },
  {
    topic: 18,
    title: 'Inflyatsiya yoki ishsizlik',
    question: 'Agar tanlashga to‘g‘ri kelsa, davlat avval qaysi muammo bilan kurashishi kerak?',
    options: [
      'Ishsizlik bilan: ishsiz odamning daromadi butunlay yo‘qoladi',
      'Inflyatsiya bilan: qimmatchilik hammaning jamg‘arma va maoshini yeydi',
    ],
  },
  {
    topic: 18,
    title: 'Diplom va ish',
    question: 'Yoshlar ishsizligining asosiy sababi nimada?',
    options: [
      'Iqtisodiyot yetarli ish o‘rni yaratmayapti',
      'Yoshlarning ko‘nikmasi bozor talabiga mos kelmayapti',
    ],
  },
  {
    topic: 18,
    title: 'Ishsizlik nafaqasi',
    question: 'Ishsizlik nafaqasini oshirish to‘g‘ri bo‘ladimi?',
    options: [
      'Ha, odam shoshilmay, malakasiga mos ish topadi',
      'Yo‘q, ish qidirishga rag‘bat susayib, budjet yuki oshadi',
    ],
  },
  {
    topic: 19,
    title: 'Daromad solig‘i',
    question: 'Jismoniy shaxslar daromad solig‘i hammaga bir xil (12%) qolishi kerakmi?',
    options: [
      'Ha, sodda va adolatli: ko‘p topgan baribir ko‘p to‘laydi',
      'Yo‘q, progressiv bo‘lsin: yuqori daromadga yuqori stavka',
    ],
  },
  {
    topic: 19,
    title: 'Shirin ichimlik solig‘i',
    question: 'Shakarli ichimlik va zararli mahsulotlarga aksizni keskin oshirish kerakmi?',
    options: [
      'Ha, sog‘liq yaxshilanadi va budjetga mablag‘ tushadi',
      'Yo‘q, kam daromadlilarga og‘ir tushadi va yashirin savdo ko‘payadi',
    ],
  },
  {
    topic: 19,
    title: 'Davlat qarzi',
    question: 'Davlat yo‘l, metro va elektr stansiyalari uchun tashqi qarz olishi to‘g‘rimi?',
    options: [
      'Ha, infratuzilma o‘sish beradi va qarzni o‘zi qoplaydi',
      'Yo‘q, qarz va foiz kelajak avlodga yuk bo‘ladi',
    ],
  },
  {
    topic: 20,
    title: 'Naqdsiz jamiyat',
    question: 'Naqd puldan butunlay voz kechib, faqat karta va telefon orqali to‘lashga o‘tish kerakmi?',
    options: [
      'Ha, qulay, shaffof va yashirin iqtisodiyot kamayadi',
      'Yo‘q, internetsiz va keksa odamlar qiynaladi, maxfiylik kamayadi',
    ],
  },
  {
    topic: 20,
    title: 'Bo‘lib to‘lash',
    question: 'Talaba yangi telefonni bo‘lib to‘lashga olishi oqilona qarormi?',
    options: [
      'Ha, ish va o‘qish uchun kerakli narsani hozir ishlatadi',
      'Yo‘q, ustama va qarz odati shaxsiy budjetni izdan chiqaradi',
    ],
  },
  {
    topic: 20,
    title: 'Asosiy stavka',
    question: 'Inflyatsiya pasayayotgan paytda Markaziy bank asosiy stavkani tez tushirishi kerakmi?',
    options: [
      'Ha, arzon kredit biznes va ish o‘rinlarini ko‘paytiradi',
      'Yo‘q, shoshilinsa, narxlar yana tezlashadi',
    ],
  },
  {
    topic: 21,
    title: 'Narxni muzlatish',
    question: 'Non, go‘sht kabi mahsulotlar qimmatlashganda davlat narxni belgilab qo‘yishi kerakmi?',
    options: [
      'Ha, aholini, ayniqsa kam ta’minlanganlarni himoya qiladi',
      'Yo‘q, taqchillik va yashirin bozor paydo bo‘ladi',
    ],
  },
  {
    topic: 21,
    title: 'Xususiylashtirish',
    question: 'Yirik davlat korxonalarini xususiy investorlarga sotish kerakmi?',
    options: [
      'Ha, xususiy egasi samaraliroq boshqaradi va budjetga mablag‘ tushadi',
      'Yo‘q, strategik tarmoqlar davlatda qolishi kerak, narx va ish o‘rinlari xavf ostida',
    ],
  },
  {
    topic: 21,
    title: 'Plastik paketlar',
    question: 'Bir martalik plastik paketlarga qarshi qaysi yo‘l yaxshiroq?',
    options: [
      'Qat’iy taqiq: natija tez va aniq bo‘ladi',
      'Iqtisodiy vosita: soliq yoki to‘lov qo‘yib, tanlovni odamga qoldirish',
    ],
  },
  {
    topic: 22,
    title: 'Subsidiya yoki manzilli yordam',
    question: 'Qaysi biri adolatliroq: arzon energiya hammagami yoki yordam faqat muhtojlargami?',
    options: [
      'Hammaga arzon tarif: hech kim e’tibordan chetda qolmaydi',
      'Manzilli yordam: mablag‘ chindan muhtojga yetadi, isrof kamayadi',
    ],
  },
  {
    topic: 22,
    title: 'Baliq yoki qarmoq',
    question: 'Kam ta’minlangan oilaga nima ko‘proq yordam beradi?',
    options: [
      'Pul nafaqasi: ehtiyoj bugun, oila o‘zi hal qiladi',
      'Kasb o‘rgatish va imtiyozli kredit: oila o‘zi daromad topadi',
    ],
  },
  {
    topic: 22,
    title: 'Eng kam ish haqi',
    question: 'Eng kam ish haqini minimal iste’mol xarajatidan ancha yuqori darajaga keskin ko‘tarish kerakmi?',
    options: [
      'Ha, mehnat qilgan odam kambag‘al bo‘lmasligi kerak',
      'Yo‘q, kichik biznes ishchi qisqartiradi yoki yashirin yollaydi',
    ],
  },
  {
    topic: 23,
    title: 'Globallashuv',
    question: 'Globallashuv O‘zbekiston yoshlari uchun ko‘proq imkoniyatmi?',
    options: [
      'Ha, xorijiy bozor, bilim va masofadan ishlash imkoni ochiladi',
      'Yo‘q, kuchli raqobat mahalliy ishlab chiqaruvchi va kadrlarni siqib chiqaradi',
    ],
  },
  {
    topic: 23,
    title: 'TMKga imtiyoz',
    question: '500 mln dollarlik zavod qurmoqchi bo‘lgan xorijiy kompaniyaga 10 yil soliq imtiyozi berish kerakmi?',
    options: [
      'Ha, ish o‘rinlari, eksport va texnologiya soliqdan qimmatroq',
      'Yo‘q, mahalliy bizneslarga teng bo‘lmagan raqobat va budjetga yo‘qotish',
    ],
  },
  {
    topic: 23,
    title: 'Frilanser va vatan',
    question: 'Iqtidorli dasturchining xorijda ishlashi mamlakat uchun yo‘qotishmi?',
    options: [
      'Ha, tayyorlangan mutaxassis boshqa iqtisodiyotda qiymat yaratadi',
      'Yo‘q, pul o‘tkazmasi, tajriba va aloqalar bilan foyda qaytadi',
    ],
  },
  {
    topic: 24,
    title: 'Jahon savdo tashkiloti',
    question: 'Jahon savdo tashkilotiga a’zolik O‘zbekiston ishlab chiqaruvchilari uchun foydalimi?',
    options: [
      'Ha, eksport bozorlari ochiladi va raqobat sifatni oshiradi',
      'Yo‘q, arzon import yosh tarmoqlarni qiyin ahvolga soladi',
    ],
  },
  {
    topic: 24,
    title: 'Yevroosiyo ittifoqi',
    question: 'O‘zbekiston Yevroosiyo iqtisodiy ittifoqiga to‘liq a’zo bo‘lishi kerakmi?',
    options: [
      'Ha, katta bozor, migrantlarga qulaylik va arzon bojxona',
      'Yo‘q, kuzatuvchilik yetarli: boj siyosatida erkinlik saqlanadi',
    ],
  },
  {
    topic: 24,
    title: 'Mehnat migratsiyasi',
    question: 'Mehnat migratsiyasi va pul o‘tkazmalari mamlakat rivojiga ko‘proq foyda keltiradimi?',
    options: [
      'Ha, oilalar daromadi oshadi va valyuta kirib keladi',
      'Yo‘q, tashqi bozorga qaramlik va ishchi kuchi yo‘qotilishi xavfli',
    ],
  },
  {
    topic: 25,
    title: 'Kuchli yoki arzon so‘m',
    question: 'Mamlakat uchun qaysi biri foydaliroq?',
    options: [
      'Mustahkam so‘m: import arzon, inflyatsiya past',
      'Arzonroq so‘m: eksportchi va mahalliy ishlab chiqaruvchi yutadi',
    ],
  },
  {
    topic: 25,
    title: 'Jamg‘arma valyutasi',
    question: 'Bugun jamg‘armani qaysi valyutada saqlash oqilonaroq?',
    options: [
      'So‘mda: omonat foizi yuqori',
      'Dollarda: so‘m qadrsizlanishidan himoya',
    ],
  },
  {
    topic: 25,
    title: 'Oltin zaxirasi',
    question: 'Xalqaro zaxiralarda oltin ulushining juda yuqori bo‘lishi yaxshimi?',
    options: [
      'Ha, oltin inqirozda ishonchli va narxi o‘sishi mumkin',
      'Yo‘q, bitta aktiv narxi tushsa, zaxira keskin kamayadi',
    ],
  },
];

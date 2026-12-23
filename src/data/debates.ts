import { localized } from '@/i18n';
/** O‘qituvchi bir bosishda ochadigan tayyor debat mavzulari. */
export interface DebatePreset {
  topic: number;
  title: string;
  question: string;
  options: [string, string];
}

export const debatePresets: DebatePreset[] = localized([
  {
    topic: 1,
    title: 'Magistratura yoki ish',
    question: 'Bitiruvchi oldida ikki yo‘l: magistraturada o‘qish yoki darhol ishga kirish. Muqobil xarajatni hisobga olsak, qaysi biri oqilona?',
    options: [
      'Magistratura: bugungi daromaddan voz kechish keyin qoplanadi',
      'Ish: tajriba va daromadni ikki yilga kechiktirish qimmatga tushadi',
    ],
  },
  {
    topic: 1,
    title: 'Soliq imtiyozi',
    question: 'Kichik biznes uchun soliq stavkasi pasaytirildi, bir yildan so‘ng shu toifadan tushum biroz kamaydi. Imtiyoz bekor qilinsinmi?',
    options: [
      'Ha, byudjetga tushum kamaygan bo‘lsa, imtiyoz o‘zini oqlamadi',
      'Yo‘q, biznes, bandlik va soliq bazasi o‘sishini ham kutib baholash kerak',
    ],
  },
  {
    topic: 1,
    title: 'Bepul narsa bormi',
    question: 'Shahar markazidagi katta yer maydonida nima qurilsin: hamma uchun bepul bog‘mi yoki ish o‘rni beradigan savdo majmuasi?',
    options: [
      'Bog‘: dam olish va toza havo daromaddan muhimroq',
      'Savdo majmuasi: ish o‘rni va soliq tushumi shahar uchun zarurroq',
    ],
  },
  {
    topic: 2,
    title: 'Robot yoki ishchi',
    question: 'Tikuvchilik fabrikasi avtomat liniya olsa, unumdorlik ikki baravar oshadi, lekin ishchilarning uchdan biri ortiqcha bo‘lib qoladi. Liniya olinsinmi?',
    options: [
      'Ha, unumdorlik oshmasa, korxona raqobatda yutqazadi va hamma ishsiz qoladi',
      'Yo‘q, ish o‘rinlari saqlanib, unumdorlik bosqichma-bosqich oshirilsin',
    ],
  },
  {
    topic: 2,
    title: 'Uzun ish kuni',
    question: 'Korxona ko‘proq mahsulot chiqarmoqchi. Ish kunini uzaytirish to‘g‘rimi yoki texnologiya va malakaga pul tikish kerakmi?',
    options: [
      'Ish vaqtini haq to‘lab uzaytirish: natija tez va xarajati aniq',
      'Texnologiya va malaka: charchagan ishchining unumi baribir pasayadi',
    ],
  },
  {
    topic: 2,
    title: 'To‘rt kunlik hafta',
    question: 'Ish haftasi to‘rt kunga qisqartirilsa, mehnat unumdorligi shuncha oshib, mahsulot kamaymaydimi?',
    options: [
      'Ha, dam olgan xodim qisqa vaqtda ham shuncha ish qiladi',
      'Yo‘q, ko‘p sohada mahsulot va daromad kamayadi',
    ],
  },
  {
    topic: 3,
    title: 'Davlat korxonasi',
    question: 'Zarar ko‘rayotgan davlat korxonasini xususiy investorga sotish kerakmi yoki davlatda qoldirib, boshqaruvini yangilash kerakmi?',
    options: [
      'Sotilsin: xususiy mulkdor o‘z pulini tejaydi va samarali boshqaradi',
      'Davlatda qolsin: yaxshi rahbar va nazorat bilan ham tuzatish mumkin',
    ],
  },
  {
    topic: 3,
    title: 'Reja yoki bozor',
    question: 'Universitetda qaysi yo‘nalishga nechta talaba qabul qilinishini kim hal qilgani ma’qul?',
    options: [
      'Davlat rejasi: mamlakatga kerakli mutaxassislar kafolatlanadi',
      'Bozor talabi: talaba va ish beruvchining tanlovi hal qilsin',
    ],
  },
  {
    topic: 3,
    title: 'Yotoqxona kimniki',
    question: 'Talabalar yotoqxonasini kim boshqargani yaxshi: davlat universitetimi yoki xususiy kompaniya?',
    options: [
      'Universitet: narx arzon va hamma talaba uchun ochiq bo‘ladi',
      'Xususiy kompaniya: sharoit va xizmat sifati raqobat tufayli yaxshilanadi',
    ],
  },
  {
    topic: 4,
    title: 'Brend narxi',
    question: 'Bir xil matodan tikilgan ikki futbolkaning biri brend yorlig‘i uchun uch baravar qimmat. Bu narx adolatlimi?',
    options: [
      'Ha, xaridor uchun naflilik faqat mato emas, obro‘ va ishonch ham',
      'Yo‘q, qiymatni mehnat va xarajat belgilaydi, yorliq ortiqcha haq',
    ],
  },
  {
    topic: 4,
    title: 'Barter qaytsa',
    question: 'Qo‘shni xizmat almashish ilovasi ochildi: dars berib, evaziga ta’mir xizmati olasiz. Bunday ayirboshlash pul o‘rnini bosa oladimi?',
    options: [
      'Ha, ishonchli ilova bo‘lsa, ko‘p xizmatni pulsiz almashsa bo‘ladi',
      'Yo‘q, umumiy o‘lchovsiz adolatli nisbat va qulay almashuv bo‘lmaydi',
    ],
  },
  {
    topic: 4,
    title: 'Raqamli pul',
    question: 'Kriptovalyuta kelajakda oddiy pulning barcha vazifalarini bajara oladimi?',
    options: [
      'Ha, texnologiya rivoji pulning yangi shaklini yaratadi',
      'Yo‘q, qiymati keskin o‘zgaradigan narsa o‘lchov va jamg‘arma bo‘lolmaydi',
    ],
  },
  {
    topic: 5,
    title: 'Onlayn bozor',
    question: 'Onlayn marketpleyslar an’anaviy bozor va do‘konlarni siqib chiqarsa, bu jamiyat uchun foydalimi?',
    options: [
      'Foydali: narx ochiq, tanlov katta, vositachilar kamayadi',
      'Zararli: mayda savdogarlar ishsiz qoladi, platforma kuchi oshib ketadi',
    ],
  },
  {
    topic: 5,
    title: 'Konsert chiptasi',
    question: 'Mashhur xonanda konsertiga chiptalar tugagach, ular ikki baravar qimmatga qayta sotilmoqda. Qayta sotish taqiqlansinmi?',
    options: [
      'Taqiqlansin: chayqovchi qiymat yaratmaydi, muxlisdan ortiqcha pul oladi',
      'Taqiqlanmasin: narx talabni ko‘rsatadi, chipta eng qadrlaganga yetadi',
    ],
  },
  {
    topic: 5,
    title: 'Davlat aralashsinmi',
    question: 'Bozor o‘zi hamma muammoni hal qila oladimi? Masalan, havoni ifloslantirayotgan zavodlar masalasida.',
    options: [
      'Bozor yetarli: xaridor va raqobat iflos ishlab chiqaruvchini jazolaydi',
      'Davlat kerak: ifloslanish narxda aks etmaydi, qoida va to‘lov zarur',
    ],
  },
  {
    topic: 6,
    title: 'Taksi tarifi',
    question: 'Yomg‘irli kechada taksi ilovasi narxni ikki baravar oshiradi. Bu adolatlimi?',
    options: [
      'Adolatli: yuqori narx ko‘proq haydovchini yo‘lga chiqaradi',
      'Adolatsiz: odamning iloji yo‘qligidan foydalanilmoqda',
    ],
  },
  {
    topic: 6,
    title: 'Oshxonada narx',
    question: 'Universitet oshxonasida tushlik narxi pastdan belgilab qo‘yilsa, talabalar yutadimi?',
    options: [
      'Yutadi: har bir talaba arzon ovqatlana oladi',
      'Yutqazadi: navbat, taqchillik va sifat pasayishi boshlanadi',
    ],
  },
  {
    topic: 6,
    title: 'Uy ijarasi',
    question: 'Sentyabrda talabalar ko‘payib, ijara narxi ko‘tariladi. Davlat ijara narxiga yuqori chegara qo‘ysinmi?',
    options: [
      'Qo‘ysin: talaba va kam daromadli oilalar himoyalanadi',
      'Qo‘ymasin: taklif kamayadi, yechim ko‘proq uy va yotoqxona qurish',
    ],
  },
  {
    topic: 7,
    title: 'Yagona yetkazuvchi',
    question: 'Faraz qiling: ikki yirik yetkazib berish ilovasi birlashib, bitta platforma bo‘lmoqchi. Bunga ruxsat berilsinmi?',
    options: [
      'Ruxsat: yirik platforma xarajatni tejaydi va xizmatni yaxshilaydi',
      'Rad etilsin: raqobat yo‘qolsa, narx va komissiya oshadi',
    ],
  },
  {
    topic: 7,
    title: 'Tabiiy monopoliya',
    question: 'Elektr tarmog‘iga bir nechta xususiy kompaniya kiritilsa, iste’molchi yutadimi?',
    options: [
      'Yutadi: raqobat xizmatni yaxshilaydi va isrofni kamaytiradi',
      'Yutmaydi: tarmoqni takrorlash qimmat, bitta nazoratli korxona arzonroq',
    ],
  },
  {
    topic: 7,
    title: 'Reklama kurashi',
    question: 'Blogerga raqib kafeni yomonlash uchun haq to‘lash holatlari bor. Blogerlar reklamasi qat’iy tartibga solinsinmi?',
    options: [
      'Ha, yashirin va yolg‘on reklama g‘irrom raqobat, javobgarlik bo‘lsin',
      'Yo‘q, auditoriya o‘zi ajratadi, ortiqcha qoida kichik biznesga zarar',
    ],
  },
  {
    topic: 8,
    title: 'Talaba chegirmasi',
    question: 'Kinoteatr va transport talabalarga arzon narx qo‘ysa, boshqalarga nisbatan adolatlimi?',
    options: [
      'Adolatli: daromadi kamroq guruh uchun narx farqi foydali',
      'Adolatsiz: bir xizmatga hamma bir xil narx to‘lashi kerak',
    ],
  },
  {
    topic: 8,
    title: 'Shaxsiy narx',
    question: 'Internet-do‘kon sizning qidiruvlaringizga qarab narxni boshqalardan qimmatroq ko‘rsatsa, bunga yo‘l qo‘yilsinmi?',
    options: [
      'Yo‘l qo‘yilsin: bu ham talabga qarab narx belgilash',
      'Taqiqlansin: shaxsiy ma’lumotdan foydalanib aldash hisoblanadi',
    ],
  },
  {
    topic: 8,
    title: 'Narx urushi',
    question: 'Raqib narxni 20 foiz tushirdi. Sizning firmangiz nima qilishi kerak?',
    options: [
      'Javoban narxni tushirish: mijozni yo‘qotsak, qaytarish qiyin',
      'Narxni saqlab, sifat va xizmatni oshirish: narx urushida hamma yutqazadi',
    ],
  },
  {
    topic: 9,
    title: 'Baho yoki tajriba',
    question: 'Ish beruvchi sifatida kimni tanlaysiz: a’lo baholi, tajribasiz bitiruvchinimi yoki o‘rtacha baholi, ikki yil ishlagan talabanimi?',
    options: [
      'A’lochi: puxta bilim va intizom uzoq muddatda ustun keladi',
      'Tajribali: amaliy ko‘nikma darhol natija beradi',
    ],
  },
  {
    topic: 9,
    title: 'Ishbay yoki oylik',
    question: 'Kafe ofitsiantlariga qat’iy oylik to‘lagan ma’qulmi yoki savdodan foiz?',
    options: [
      'Qat’iy oylik: barqaror daromad va jamoada tinchlik',
      'Savdodan foiz: yaxshi ishlagan ko‘proq oladi, xizmat yaxshilanadi',
    ],
  },
  {
    topic: 9,
    title: 'Maosh sir bo‘lsinmi',
    question: 'Korxonada barcha xodimlarning ish haqi ochiq e’lon qilinishi kerakmi?',
    options: [
      'Ochiq bo‘lsin: asossiz farq va kamsitish kamayadi',
      'Sir qolsin: ochiqlik hasad va nizolarni ko‘paytiradi',
    ],
  },
  {
    topic: 10,
    title: 'Startap yoki lavozim',
    question: 'Sizga ikkita taklif: yirik bankda barqaror ish yoki do‘stlar bilan startap ochish. Qaysi biri to‘g‘ri tanlov?',
    options: [
      'Bank: tajriba, aloqalar va jamg‘arma yig‘ib, keyin biznes ochish',
      'Startap: yoshlikda tavakkal arzon, xatodan ham o‘rganiladi',
    ],
  },
  {
    topic: 10,
    title: 'Qarzga biznes',
    question: 'Tajribasiz talaba biznes ochish uchun bank krediti olishi kerakmi?',
    options: [
      'Ha, aniq hisob-kitob bo‘lsa, kredit imkoniyatni tezlashtiradi',
      'Yo‘q, avval kichik o‘z mablag‘i bilan g‘oyani sinab ko‘rish kerak',
    ],
  },
  {
    topic: 10,
    title: 'Franshiza yoki o‘z brend',
    question: 'Qahvaxona ochmoqchisiz. Mashhur franshizani olasizmi yoki o‘z brendingizni yaratasizmi?',
    options: [
      'Franshiza: sinalgan model va tanilgan nom xatarni kamaytiradi',
      'O‘z brendi: erkinlik katta, to‘lovsiz va foyda butunlay o‘zingizniki',
    ],
  },
  {
    topic: 11,
    title: 'Aziza ishdan ketsinmi',
    question: 'Aziza qandolat sexi ochsa, oyiga 8 mln so‘m buxgalteriya foydasi ko‘radi, lekin 6 mln maosh, 2 mln ijara va 1 mln depozit foizidan voz kechadi. Sex ochsinmi?',
    options: [
      'Ochsin: sex kelajakda kengayadi va foyda o‘sadi',
      'Ochmasin: ichki xarajatlar hisobga olinsa, iqtisodiy foyda manfiy',
    ],
  },
  {
    topic: 11,
    title: 'Zarardagi kafe',
    question: 'Kafe yozda zarar ko‘ryapti: tushum o‘zgaruvchi xarajatlarni qoplaydi, ijarani esa to‘liq qoplamaydi. Vaqtincha yopilsinmi?',
    options: [
      'Ishlashda davom etsin: doimiy xarajatning bir qismi baribir qoplanadi',
      'Yopilsin: zarar ko‘rib ishlash qarzni va xatarni oshiradi',
    ],
  },
  {
    topic: 11,
    title: 'Arzon xomashyo',
    question: 'Foydani oshirish uchun korxona arzonroq, ammo sifati pastroq xomashyoga o‘tishi to‘g‘rimi?',
    options: [
      'To‘g‘ri: narx ham tushsa, arzon mahsulotga xaridor topiladi',
      'Noto‘g‘ri: obro‘ va mijoz yo‘qoladi, foydani unumdorlik bilan oshirish kerak',
    ],
  },
  {
    topic: 12,
    title: 'Suv pullik bo‘lsinmi',
    question: 'Fermerlar sug‘orish suvi uchun to‘liq haq to‘lashi kerakmi?',
    options: [
      'Ha, pullik suv tejashga va tomchilatib sug‘orishga undaydi',
      'Yo‘q, xarajat oshib, oziq-ovqat qimmatlashadi va kichik fermer qiynaladi',
    ],
  },
  {
    topic: 12,
    title: 'Katta klaster yoki oila',
    question: 'Qishloq xo‘jaligini qaysi biri yaxshiroq rivojlantiradi: yirik agroklasterlarmi yoki oilaviy fermer xo‘jaliklarimi?',
    options: [
      'Klaster: sarmoya, texnologiya va qayta ishlash bir joyda',
      'Oilaviy xo‘jalik: yer egasi ko‘proq g‘amxo‘r, daromad qishloqda qoladi',
    ],
  },
  {
    topic: 12,
    title: 'Yerga uy qurilsinmi',
    question: 'Shahar chekkasidagi unumdor ekin yeriga uy-joy majmuasi qurishga ruxsat berilsinmi?',
    options: [
      'Berilsin: uy-joyga talab katta, yer ko‘proq daromad keltiradi',
      'Berilmasin: unumdor yer cheklangan va uni qayta tiklab bo‘lmaydi',
    ],
  },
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
]);

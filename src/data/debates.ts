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
];

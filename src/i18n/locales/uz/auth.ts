import type en from '../en/auth'
import type { Widen } from '../types'

const auth: Widen<typeof en> = {
  landing: {
    eyebrow: 'Ingliz tilida gapirish · har kuni',
    title: 'AI ustoz va dunyo bo‘ylab suhbatdoshlar bilan ingliz tilida gapiring',
    lead: 'Qisqa darslar, ovozli AI suhbatdosh, talaffuz murabbiyi, IELTS mock imtihonlari va yoshi tasdiqlangan kattalar bilan xavfsiz jonli suhbat.',
    chooseLanguage: 'Interfeys tilini tanlang:',
    start: 'Bepul boshlash',
    login: 'Menda akkaunt bor',
    safetyNote: 'Notanishlar bilan jonli suhbat faqat yoshi tasdiqlangan kattalar uchun. 18 yoshgacha bo‘lganlar uchun alohida xavfsiz rejim bor.',
    imageAlt: 'Mikrofon oldida ingliz tilida mashq qilayotgan talaba',
    bandBubble: 'IELTS taxmini, rasmiy emas',
    cycleTitle: 'Qanday ishlaydi',
    safetyLayer: 'Har bir bosqichda xavfsizlik qatlami ishlaydi: yosh tekshiruvi, AI va inson moderatsiyasi, kontakt almashish bloklanadi.',
    steps: {
      level: { title: 'Darajangizni aniqlang', text: '12 savollik moslashuvchan test' },
      lesson: { title: 'Har kuni qisqa dars', text: 'Grammatika, lug‘at, takrorlash' },
      ai: { title: 'AI bilan mashq', text: 'Ovozli suhbat, uyaltirmasdan' },
      live: { title: 'Odamlar bilan gapiring', text: 'Tasdiqlangan 18+ suhbatdoshlar' },
      result: { title: 'Natijani ko‘ring', text: 'Fikr-mulohaza va IELTS taxmini' },
    },
    pillars: {
      learn: { title: 'O‘rganish', text: 'Daraja testi, shaxsiy reja, o‘z tilingizda tushuntirilgan darslar, takrorlash tizimi.' },
      ai: { title: 'AI bilan mashq', text: 'Ovozli ustoz, rolli vaziyatlar va talaffuz murabbiyi — xatolar uyaltirmasdan ko‘rsatiladi.' },
      live: { title: 'Jonli suhbat', text: 'Boshqa davlatlardagi o‘quvchilar bilan “aqlli random” 1:1 suhbat, moderatsiya ostida.' },
      ielts: { title: 'Natija va IELTS', text: 'Har suhbatdan keyin fikr-mulohaza, mock imtihonlar va taxminiy diapazon.' },
    },
  },
  auth: {
    eyebrow: 'SpeakUp AI',
    title: 'Kirish yoki ro‘yxatdan o‘tish',
    lead: 'Bir martalik kod yuboramiz. Parol kerak emas.',
    codeTitle: 'Kodni kiriting',
    codeLead: '{{destination}} ga 6 xonali kod yubordik.',
    channel: 'Kirish usuli',
    phone: 'Telefon',
    email: 'Email',
    invalidPhone: 'Telefon raqamini +998 90 123 45 67 ko‘rinishida kiriting.',
    invalidEmail: 'To‘g‘ri email manzilini kiriting.',
    getCode: 'Kod olish',
    google: 'Google orqali davom etish',
    apple: 'Apple orqali davom etish',
    devCode: 'Sinov rejimi: kod SMS o‘rniga shu yerda ko‘rsatiladi: {{code}}',
    code: 'Xabardagi kod',
    verify: 'Kirish',
    change: 'Raqamni o‘zgartirish',
    resend: 'Qayta yuborish',
    resendIn: '{{s}} s dan keyin qayta yuborish',
    terms: 'Davom etish orqali foydalanish shartlari va maxfiylik siyosatini qabul qilasiz. Ma’lumotlaringiz sotilmaydi va reklama uchun ulashilmaydi.',
  },
}

export default auth

import type { L10n } from './lessons'
import { asset } from '@/lib/asset'

const british = 'https://takeielts.britishcouncil.org'
const practice = british + '/prepare/ielts-free-practice-mock-tests/'
const agency = 'https://gov.uz/oz/uzbmb/sections/view/'

export interface Source { name: L10n; url: string }
const src = (name: L10n, url: string): Source => ({ name, url })

const sample = src({ uz: 'UZBMB · Multilevel namunalari', ru: 'UZBMB · образцы Multilevel', en: 'UZBMB · Multilevel samples' }, agency + '49518')
const format = src({ uz: 'UZBMB · test tuzilishi', ru: 'UZBMB · структура теста', en: 'UZBMB · test structure' }, agency + '49512')
const criteria = src({ uz: 'UZBMB · baholash mezonlari', ru: 'UZBMB · критерии оценки', en: 'UZBMB · assessment criteria' }, agency + '49531')
const newWriting = src({ uz: 'UZBMB · Writing topshiriqlari (PDF)', ru: 'UZBMB · задания Writing (PDF)', en: 'UZBMB · Writing tasks (PDF)' }, 'https://api-portal.gov.uz/uploads/165/2025/10/13/99dfbb36-0f1d-2c70-8a4e-e1382a5f255b_media_.pdf')
const writingRubric = src({ uz: 'UZBMB · Writing mezonlari (PDF)', ru: 'UZBMB · критерии Writing (PDF)', en: 'UZBMB · Writing criteria (PDF)' }, 'https://api-portal.gov.uz/uploads/165/2025/10/13/b260e792-2fc6-630d-5bfe-399a2a0e55b6_media_.pdf')
const newSpeaking = src({ uz: 'UZBMB · Speaking formati (PDF)', ru: 'UZBMB · формат Speaking (PDF)', en: 'UZBMB · Speaking format (PDF)' }, 'https://uzbmb.uz/upload/file/pdf/phone/Speaking_format.pdf')
const bandGuide = src({ uz: 'British Council · IELTS baholash mezonlari', ru: 'British Council · критерии IELTS', en: 'British Council · how IELTS is assessed' }, british + '/results/how-is-ielts-assessed')
const bc = (name: L10n, path: string) => src(name, practice + path)

export interface GuideQuestion { question: string; choices: string[]; correct: number; explanation: L10n }
export interface GuidePrompt { name: string; title: string; target: L10n; prompt: string; table?: string[][] }
export interface Guide {
  id: string
  skill: 'Listening' | 'Reading' | 'Writing' | 'Speaking'
  title: L10n
  facts: L10n
  summary: L10n
  sources: Source[]
  task: string
  text?: string
  audio?: string
  questions?: GuideQuestion[]
  prompts?: GuidePrompt[]
}

const listening: Guide = {
  id: 'ielts-listening', skill: 'Listening',
  title: { uz: 'Eshitilgan ma’lumotni aniqlashtirish', ru: 'Уточнение услышанной информации', en: 'Pinning down what you hear' },
  facts: { uz: 'Academic va General Training · 4 qism · 40 savol · audio bir marta eshittiriladi', ru: 'Academic и General Training · 4 части · 40 вопросов · аудио звучит один раз', en: 'Academic and General Training · 4 parts · 40 questions · audio is played once' },
  summary: { uz: 'Savollarni oldindan o‘qing. Xabarda ikkita xona yoki vaqt aytilsa, qaysi biri oxirida tasdiqlanganini yozib oling.', ru: 'Читайте вопросы заранее. Если звучат два варианта комнаты или времени, запишите тот, что подтверждён в конце.', en: 'Read the questions in advance. If two rooms or times are mentioned, note the one confirmed at the end.' },
  sources: [bc({ uz: 'British Council · Listening audio va javoblar', ru: 'British Council · аудио и ответы Listening', en: 'British Council · Listening audio and answers' }, 'academic/listening')],
  task: 'A visit to the seed library',
  audio: asset('media/guides/guide-ielts.mp3'),
  text: 'This is a message for everyone joining the city seed library tour. Your ticket says to meet in Room Fourteen. That room is being painted, so go straight to Room Eighteen instead. Please bring your own pencil to label the seed packets. The library will provide the envelopes. The tour begins at a quarter past two.',
  questions: [
    { question: 'Which room should visitors go to?', choices: ['Room 14', 'Room 18', 'Room 40'], correct: 1, explanation: { uz: 'Chiptada 14-xona ko‘rsatilgan, ammo ta’mirlash sababli guruh 18-xonada yig‘iladi.', ru: 'В билете указана комната 14, но из-за ремонта группа собирается в комнате 18.', en: 'The ticket says Room 14, but because of painting the group meets in Room 18.' } },
    { question: 'What must each visitor bring?', choices: ['An envelope', 'Some seeds', 'A pencil'], correct: 2, explanation: { uz: 'Kutubxona konvert beradi. Qalamni ishtirokchi olib keladi.', ru: 'Конверты даёт библиотека. Карандаш приносит участник.', en: 'The library provides envelopes. Visitors bring a pencil.' } },
    { question: 'When does the tour start?', choices: ['2:15', '2:30', '2:45'], correct: 0, explanation: { uz: '“A quarter past two” — soat ikkidan o‘n besh daqiqa o‘tgan.', ru: '“A quarter past two” — пятнадцать минут третьего.', en: '“A quarter past two” means 2:15.' } },
  ],
}

const speaking: Guide = {
  id: 'ielts-speaking', skill: 'Speaking',
  title: { uz: 'Qisqa javobdan muhokamaga o‘tish', ru: 'От короткого ответа к обсуждению', en: 'From short answers to discussion' },
  facts: { uz: 'Academic va General Training · 3 qism · jami 11–14 daqiqa', ru: 'Academic и General Training · 3 части · 11–14 минут', en: 'Academic and General Training · 3 parts · 11–14 minutes in total' },
  summary: { uz: '1-qismda tanish mavzuni tushuntiring. 2-qismda bir daqiqa reja tuzib, 1–2 daqiqa gapiring. 3-qismda shu mavzu bo‘yicha kengroq fikr bildiring.', ru: 'В части 1 рассказывайте о знакомом. В части 2 минуту готовьтесь и говорите 1–2 минуты. В части 3 обсуждайте тему шире.', en: 'In Part 1 explain familiar topics. In Part 2 plan for a minute and talk for 1–2 minutes. In Part 3 discuss the topic more broadly.' },
  sources: [bc({ uz: 'British Council · Speaking qismlari', ru: 'British Council · части Speaking', en: 'British Council · Speaking parts' }, 'academic/speaking'), bandGuide],
  task: 'Repair and reuse',
  prompts: [
    { name: 'Part 1', title: 'Everyday habits', target: { uz: 'Har javobga sabab yoki misol qo‘shing', ru: 'Добавляйте причину или пример к каждому ответу', en: 'Add a reason or example to each answer' }, prompt: 'Which everyday object do you use most? How do you look after it? When do you usually replace something you own?' },
    { name: 'Part 2', title: 'An object that got a second life', target: { uz: '1 daqiqa tayyorgarlik · 1–2 daqiqa nutq', ru: '1 минута подготовки · 1–2 минуты речи', en: '1 minute to prepare · 1–2 minutes to speak' }, prompt: 'Describe an object that you or someone you know repaired. Say what it was, what went wrong, how it was fixed and why keeping it mattered.' },
    { name: 'Part 3', title: 'Who should teach repair skills?', target: { uz: 'Fikringizni asoslang va istisno keltiring', ru: 'Обоснуйте мнение и приведите исключение', en: 'Justify your view and give an exception' }, prompt: 'Would repair workshops be useful in schools? When might replacing an object make more sense than repairing it?' },
  ],
}

const academicReading: Guide = {
  id: 'ielts-academic-reading', skill: 'Reading',
  title: { uz: 'Tadqiqot xulosasini dalil bilan solishtirish', ru: 'Сверять вывод исследования с данными', en: 'Checking research claims against evidence' },
  facts: { uz: 'Academic · 3 ta uzun matn · 40 savol · 60 daqiqa', ru: 'Academic · 3 длинных текста · 40 вопросов · 60 минут', en: 'Academic · 3 long passages · 40 questions · 60 minutes' },
  summary: { uz: 'Da’voning egasi va qamroviga e’tibor bering. Aytilgan natija, unga zid dalil va tekshirilmagan taxminni ajrating.', ru: 'Обращайте внимание, кто делает утверждение и насколько оно широкое. Различайте результат, противоречащие данные и непроверенные предположения.', en: 'Notice who makes a claim and how broad it is. Separate stated results, contrary evidence and untested assumptions.' },
  sources: [bc({ uz: 'British Council · Academic Reading', ru: 'British Council · Academic Reading', en: 'British Council · Academic Reading' }, 'academic/reading')],
  task: 'What can a school garden study show?',
  text: 'Four school gardening clubs counted visiting bees on Friday afternoons. In May, two clubs planted lavender beside their vegetable beds. Those clubs recorded more bee visits in June than in May. However, they also doubled the time they spent counting. The remaining clubs kept their original schedule. None of the clubs recorded the weather. Next spring, all four will count for the same number of minutes and note the temperature.',
  questions: [
    { question: 'The two clubs with lavender recorded more bee visits in June.', choices: ['True', 'False', 'Not given'], correct: 0, explanation: { uz: 'Matnda shu ikki klub iyunda ko‘proq ari qayd etgani aniq aytilgan.', ru: 'В тексте прямо сказано, что эти два клуба записали больше пчёл в июне.', en: 'The text states that those clubs recorded more bee visits in June.' } },
    { question: 'Lavender caused the increase in bee visits.', choices: ['True', 'False', 'Not given'], correct: 2, explanation: { uz: 'Sanash vaqti ham ikki baravar oshgan, shuning uchun sababni aniqlab bo‘lmaydi.', ru: 'Время подсчёта тоже удвоилось, поэтому причину установить нельзя.', en: 'Counting time also doubled, so the cause cannot be established.' } },
    { question: 'The clubs recorded the weather during the study.', choices: ['True', 'False', 'Not given'], correct: 1, explanation: { uz: '“None of the clubs recorded the weather” — da’voga zid.', ru: '“None of the clubs recorded the weather” — противоречит утверждению.', en: '“None of the clubs recorded the weather” contradicts the claim.' } },
  ],
}

const generalReading: Guide = {
  id: 'ielts-general-reading', skill: 'Reading',
  title: { uz: 'E’londagi shartlarga mos variantni tanlash', ru: 'Выбор варианта по условиям объявления', en: 'Matching conditions in a notice' },
  facts: { uz: 'General Training · 3 bo‘lim · 40 savol · 60 daqiqa', ru: 'General Training · 3 раздела · 40 вопросов · 60 минут', en: 'General Training · 3 sections · 40 questions · 60 minutes' },
  summary: { uz: 'E’lon yoki yo‘riqnomada vaqt, vazifa va talabni toping. Variantni belgilashdan oldin uchalasi ham matnga mosligini tekshiring.', ru: 'Найдите в объявлении время, задачу и требование. Перед выбором проверьте, что совпадают все три.', en: 'Find the time, task and requirement in the notice. Check all three match before choosing.' },
  sources: [bc({ uz: 'British Council · General Training Reading', ru: 'British Council · General Training Reading', en: 'British Council · General Training Reading' }, 'general-training/reading')],
  task: 'Choose a community fair shift',
  text: 'Welcome desk — Saturday, 09:00–11:00. Volunteers give visitors a map. Please attend a briefing at 08:45. Book stall — Saturday, 13:00–15:00. Volunteers sort donated books by topic. No experience is needed. Clean-up team — Sunday, 10:00–11:00. Gloves are provided. All volunteers should bring drinking water. To change a shift, write to the organiser by Thursday evening.',
  questions: [
    { question: 'Mia is free only after midday on Saturday. Which shift can she take?', choices: ['Welcome desk', 'Book stall', 'Clean-up team'], correct: 1, explanation: { uz: 'Shanba kuni tushdan keyin faqat 13:00 dagi kitob rastasi bor.', ru: 'В субботу после полудня есть только книжный стенд в 13:00.', en: 'Only the book stall at 13:00 is after midday on Saturday.' } },
    { question: 'What does a welcome-desk volunteer do before the shift starts?', choices: ['Sort donated books', 'Collect gloves', 'Attend a briefing'], correct: 2, explanation: { uz: 'Yo‘riqnoma 08:45 da, navbatchilik 09:00 da boshlanadi.', ru: 'Инструктаж в 08:45, смена начинается в 09:00.', en: 'The briefing is at 08:45; the shift starts at 09:00.' } },
    { question: 'Which item should all three teams bring?', choices: ['Drinking water', 'A printed map', 'Work gloves'], correct: 0, explanation: { uz: 'Ichimlik suvi barcha ko‘ngillilar uchun aytilgan, qo‘lqopni tashkilotchilar beradi.', ru: 'Воду должны взять все волонтёры, перчатки выдают организаторы.', en: 'Water is required for all volunteers; gloves are provided.' } },
  ],
}

const academicWriting: Guide = {
  id: 'ielts-academic-writing', skill: 'Writing',
  title: { uz: 'Jadvaldan xulosa va esse yozish', ru: 'Обзор таблицы и эссе', en: 'Summarising data and writing an essay' },
  facts: { uz: 'Academic · 2 topshiriq · 60 daqiqa · Task 2 ikki baravar og‘irroq', ru: 'Academic · 2 задания · 60 минут · Task 2 весит вдвое больше', en: 'Academic · 2 tasks · 60 minutes · Task 2 carries double weight' },
  summary: { uz: 'Task 1 da asosiy xususiyatlarni taqqoslang. Task 2 da savolga javob berib, sabablarni misollar bilan rivojlantiring.', ru: 'В Task 1 сравнивайте главные особенности. В Task 2 отвечайте на вопрос и развивайте причины примерами.', en: 'In Task 1 compare the key features. In Task 2 answer the question and develop reasons with examples.' },
  sources: [bc({ uz: 'British Council · Academic Writing', ru: 'British Council · Academic Writing', en: 'British Council · Academic Writing' }, 'academic/writing'), bandGuide],
  task: 'Working with evidence',
  prompts: [
    { name: 'Task 1', title: 'Library visits by service', target: { uz: 'Kamida 150 so‘z · ~20 daqiqa', ru: 'Минимум 150 слов · ~20 минут', en: 'At least 150 words · ~20 minutes' }, prompt: 'The table shows visits to three services at one public library in February and March. Summarise the main changes and compare the figures where relevant.', table: [['Service', 'February visits', 'March visits'], ['Online catalogue', '240', '360'], ['Enquiry desk', '300', '270'], ['Study rooms', '180', '210']] },
    { name: 'Task 2', title: 'How should a library spend its budget?', target: { uz: 'Kamida 250 so‘z · ~40 daqiqa', ru: 'Минимум 250 слов · ~40 минут', en: 'At least 250 words · ~40 minutes' }, prompt: 'Some people think public libraries should spend more money on digital services. Others prefer investment in places to study together. Discuss both views and give your own opinion.' },
  ],
}

const generalWriting: Guide = {
  id: 'ielts-general-writing', skill: 'Writing',
  title: { uz: 'Xat va dalilli esse yozish', ru: 'Письмо и аргументированное эссе', en: 'Letters and argued essays' },
  facts: { uz: 'General Training · 2 topshiriq · 60 daqiqa · Task 2 ikki baravar og‘irroq', ru: 'General Training · 2 задания · 60 минут · Task 2 весит вдвое больше', en: 'General Training · 2 tasks · 60 minutes · Task 2 carries double weight' },
  summary: { uz: 'Task 1 da kimga va nima maqsadda yozayotganingizni hisobga oling. Task 2 da har bir fikrga dalil yoki misol bering.', ru: 'В Task 1 учитывайте адресата и цель. В Task 2 подкрепляйте каждую мысль доводом или примером.', en: 'In Task 1 keep the reader and purpose in mind. In Task 2 support each idea with evidence or an example.' },
  sources: [bc({ uz: 'British Council · General Training Writing', ru: 'British Council · General Training Writing', en: 'British Council · General Training Writing' }, 'general-training/writing'), bandGuide],
  task: 'Writing to someone who can help',
  prompts: [
    { name: 'Task 1', title: 'Change a volunteer induction time', target: { uz: 'Kamida 150 so‘z · ~20 daqiqa', ru: 'Минимум 150 слов · ~20 минут', en: 'At least 150 words · ~20 minutes' }, prompt: 'You have booked an induction at a community club, but your availability has changed. Write a letter to the coordinator. Identify the session, explain why you cannot attend and suggest two alternative times.' },
    { name: 'Task 2', title: 'Do short volunteering projects help?', target: { uz: 'Kamida 250 so‘z · ~40 daqiqa', ru: 'Минимум 250 слов · ~40 минут', en: 'At least 250 words · ~40 minutes' }, prompt: 'Some people think volunteering is useful only when people make a long commitment. To what extent do you agree?' },
  ],
}

const multiListening: Guide = {
  id: 'cefr-multi-listening', skill: 'Listening',
  title: { uz: 'E’londa kimga qanday ko‘rsatma berilganini topish', ru: 'Кому и какая инструкция дана в объявлении', en: 'Who is told what in an announcement' },
  facts: { uz: 'UZBMB Multilevel B1–C1 · 6 qism · 35 savol · 45 daqiqa · har matn ikki marta', ru: 'UZBMB Multilevel B1–C1 · 6 частей · 35 вопросов · 45 минут · каждый текст дважды', en: 'UZBMB Multilevel B1–C1 · 6 parts · 35 questions · 45 minutes · each text twice' },
  summary: { uz: 'Birinchi tinglashda vaziyatni aniqlang. Ikkinchisida kimga, qayerga yoki qachon degan savolga javob beruvchi so‘zlarni tekshiring.', ru: 'При первом прослушивании поймите ситуацию. При втором проверьте слова, отвечающие на «кому», «куда», «когда».', en: 'On the first listen, get the situation. On the second, check the words that answer who, where or when.' },
  sources: [format, sample],
  task: 'Saturday at Riverside Library',
  audio: asset('media/guides/guide-cefr.mp3'),
  text: 'Welcome to Riverside Library. On Saturday, the board game group meets upstairs in the Green Room at eleven. If you have never played before, arrive ten minutes earlier for a short lesson. You do not need to buy a game. The club has several sets, but please bring a notebook to keep your scores.',
  questions: [
    { question: 'Where does the club meet?', choices: ['At the main desk', 'In the garden', 'In the Green Room'], correct: 2, explanation: { uz: 'E’londa yuqori qavatdagi Green Room aniq aytilgan.', ru: 'В объявлении прямо названа Green Room наверху.', en: 'The announcement names the Green Room upstairs.' } },
    { question: 'When should a first-time player arrive?', choices: ['10:50', '11:00', '11:10'], correct: 0, explanation: { uz: 'Mashg‘ulot 11:00 da; yangi qatnashchilar 10 daqiqa oldin — 10:50 da keladi.', ru: 'Начало в 11:00; новичкам — на 10 минут раньше, в 10:50.', en: 'It starts at 11:00; newcomers come ten minutes earlier, at 10:50.' } },
    { question: 'Why should players bring a notebook?', choices: ['To copy directions', 'To record points', 'To draw game pieces'], correct: 1, explanation: { uz: '“To keep your scores” — ochkolarni yozib borish.', ru: '“To keep your scores” — записывать очки.', en: '“To keep your scores” means recording points.' } },
  ],
}

const multiReading: Guide = {
  id: 'cefr-multi-reading', skill: 'Reading',
  title: { uz: 'Asosiy fikr va tafsilotlarni ajratish', ru: 'Главная мысль и детали', en: 'Main idea versus detail' },
  facts: { uz: 'UZBMB Multilevel B1–C1 · 5 qism · 35 savol · 60 daqiqa', ru: 'UZBMB Multilevel B1–C1 · 5 частей · 35 вопросов · 60 минут', en: 'UZBMB Multilevel B1–C1 · 5 parts · 35 questions · 60 minutes' },
  summary: { uz: 'Avval matnga mos sarlavha tanlang. Keyin o‘zgargan joylarni topib, savoldagi ifoda matnda qanday qayta aytilganini qarang.', ru: 'Сначала подберите заголовок. Затем найдите изменения и посмотрите, как формулировка вопроса перефразирована в тексте.', en: 'Choose a title first. Then find what changed and see how the question wording is paraphrased in the text.' },
  sources: [format, sample],
  task: 'A different way to borrow tools',
  text: 'Brook Lane Library lends simple tools as well as books. In September, many people asked for tools on Wednesdays, when the tool desk was closed. For a six-week trial the library moved its Tuesday evening session to Wednesday. Saturday hours stayed the same. During the trial more people collected tools after work. The library will ask borrowers for their views before it makes the change permanent.',
  questions: [
    { question: 'Which title best fits the whole text?', choices: ['A library tests a new tool-desk schedule', 'A town buys more gardening tools', 'Why the library will close on Saturdays'], correct: 0, explanation: { uz: 'Asosiy mazmun — kutubxona yangi jadvalni sinab ko‘rmoqda.', ru: 'Главное — библиотека тестирует новое расписание.', en: 'The main point is that the library is trialling a new schedule.' } },
    { question: 'Which part of the schedule did not change?', choices: ['Tuesday evening', 'Wednesday evening', 'Saturday hours'], correct: 2, explanation: { uz: 'Shanba kungi vaqt o‘zgarmagan, kechki navbatchilik seshanbadan chorshanbaga ko‘chgan.', ru: 'Субботние часы не изменились; вечерняя смена перенесена со вторника на среду.', en: 'Saturday hours stayed the same; the evening session moved from Tuesday to Wednesday.' } },
    { question: 'What will the library do before making its final decision?', choices: ['Close the tool desk', 'Collect opinions from borrowers', 'Move the tool desk outside'], correct: 1, explanation: { uz: '“Ask borrowers for their views” — foydalanuvchilardan fikr so‘rash.', ru: '“Ask borrowers for their views” — спросить мнение читателей.', en: '“Ask borrowers for their views” means collecting opinions.' } },
  ],
}

const multiWriting: Guide = {
  id: 'cefr-multi-writing', skill: 'Writing',
  title: { uz: 'Bitta vaziyatga ikki uslubda yozish', ru: 'Одна ситуация — два стиля', en: 'One situation, two registers' },
  facts: { uz: 'UZBMB Multilevel B1–C1 · 2 qism · 3 ta yozma javob · 60 daqiqa', ru: 'UZBMB Multilevel B1–C1 · 2 части · 3 письменных ответа · 60 минут', en: 'UZBMB Multilevel B1–C1 · 2 parts · 3 written answers · 60 minutes' },
  summary: { uz: '1.1 va 1.2 bitta xabarga bog‘liq: do‘stga va mas’ul shaxsga yozilgan javobda ohangni o‘zgartiring. 2-qismda fikringizni misollar bilan rivojlantiring.', ru: '1.1 и 1.2 связаны одним сообщением: меняйте тон для друга и для официального лица. В части 2 развивайте мнение примерами.', en: '1.1 and 1.2 share one message: change the tone for a friend and for an official. In Part 2 develop your opinion with examples.' },
  sources: [newWriting, writingRubric, sample],
  task: 'Writing for different readers',
  prompts: [
    { name: 'Task 1.1', title: 'Message a friend about the workshop', target: { uz: 'Norasmiy xat · ~50 so‘z', ru: 'Неформальное письмо · ~50 слов', en: 'Informal email · ~50 words' }, prompt: 'Your Saturday art club must move its outdoor workshop indoors because of heavy rain. Write an email to a friend in the club. Say how you feel about the change and suggest one indoor activity.' },
    { name: 'Task 1.2', title: 'Write to the workshop organiser', target: { uz: 'Rasmiy xat · 120–150 so‘z', ru: 'Официальное письмо · 120–150 слов', en: 'Formal email · 120–150 words' }, prompt: 'Email the club organiser. Explain how the change affects members, suggest an activity for the new venue and say what the club would need to prepare.' },
    { name: 'Task 2', title: 'Join a discussion about learning skills', target: { uz: 'Forum posti · 180–200 so‘z', ru: 'Пост на форуме · 180–200 слов', en: 'Forum post · 180–200 words' }, prompt: 'Is it better to learn a practical skill from a friend or in a class? Write a post explaining your opinion, consider another point of view and give a specific example.' },
  ],
}

const multiSpeaking: Guide = {
  id: 'cefr-multi-speaking', skill: 'Speaking',
  title: { uz: 'Tanish mavzudan dalilli muhokamaga', ru: 'От знакомой темы к аргументированной дискуссии', en: 'From familiar topics to argued discussion' },
  facts: { uz: 'UZBMB Multilevel · 1.1, 1.2, 2- va 3-qismlar', ru: 'UZBMB Multilevel · части 1.1, 1.2, 2 и 3', en: 'UZBMB Multilevel · Parts 1.1, 1.2, 2 and 3' },
  summary: { uz: '1.1 — kundalik savollar. 1.2 — ikki rasm bo‘yicha. 2-qism — bir mavzudagi uch savol. 3-qism — bitta fikrning ikki tomoni.', ru: '1.1 — бытовые вопросы. 1.2 — по двум картинкам. Часть 2 — три вопроса по теме. Часть 3 — две стороны одной идеи.', en: '1.1 everyday questions. 1.2 two pictures. Part 2 three questions on one topic. Part 3 two sides of one idea.' },
  sources: [newSpeaking, criteria],
  task: 'Ways to learn together',
  prompts: [
    { name: 'Part 1.1', title: 'Your usual study habits', target: { uz: 'Har savolga 30 soniya', ru: '30 секунд на вопрос', en: '30 seconds per question' }, prompt: 'Where do you usually study? Which part of the day is best for learning something new? What helps you remember a difficult word?' },
    { name: 'Part 2', title: 'Learning something difficult', target: { uz: '1 daqiqa reja · 2 daqiqa nutq', ru: '1 минута план · 2 минуты речь', en: '1 minute plan · 2 minutes talk' }, prompt: 'Describe a time you learned a difficult skill. What made it difficult? How did you change the way you practised? How might this help you learn another skill?' },
    { name: 'Part 3', title: 'Should every school run a homework club?', target: { uz: '1 daqiqa reja · 2 daqiqa muhokama', ru: '1 минута план · 2 минуты дискуссия', en: '1 minute plan · 2 minutes discussion' }, prompt: 'Consider both sides: every school should run an after-school homework club. Think about access to help and a quiet space, then about travel home and other activities.' },
  ],
}

export const GUIDES = {
  academic: [listening, academicReading, academicWriting, speaking],
  general: [listening, generalReading, generalWriting, speaking],
  multi: [multiListening, multiReading, multiWriting, multiSpeaking],
}

export const EXTRA_SOURCES = {
  IELTS: [src({ uz: 'British Council · barcha bepul IELTS testlari', ru: 'British Council · все бесплатные тесты IELTS', en: 'British Council · all free IELTS practice tests' }, practice), bandGuide],
  CEFR: [sample, format, criteria],
}

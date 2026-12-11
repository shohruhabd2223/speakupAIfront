import type { Partner, TutorScenario } from '@/api/types'
import type { L10n } from './lessons'

/** AI tutor scenarios (AI-04). Dialogue content is English; titles and roles follow the interface language. */
export const SCENARIOS: (Omit<TutorScenario, 'title' | 'role'> & { title: L10n; role: L10n; icon: string })[] = [
  {
    id: 'free',
    icon: 'chat',
    level: 'A2–C1',
    title: { uz: 'Erkin suhbat', ru: 'Свободный разговор', en: 'Free conversation' },
    role: { uz: 'Istalgan mavzuda gaplashing. AI darajangizga mos savol beradi.', ru: 'Говорите на любую тему. ИИ задаёт вопросы под ваш уровень.', en: 'Talk about anything. The AI asks questions at your level.' },
    opener: 'Hi! I’m your AI speaking partner. What did you do today?',
    followUps: [
      'That sounds interesting. What was the best part of it?',
      'Why do you think that is?',
      'Can you give me an example from your own life?',
      'How is that different from what people usually do in your city?',
      'If you could change one thing about it, what would it be?',
      'Great. Let’s try something harder: what might happen in ten years?',
    ],
    phrases: ['To be honest…', 'What I mean is…', 'For example…', 'On the other hand…'],
  },
  {
    id: 'interview',
    icon: 'briefcase',
    level: 'B1–C1',
    title: { uz: 'Ish intervyusi', ru: 'Собеседование', en: 'Job interview' },
    role: { uz: 'AI — xalqaro kompaniyadagi HR menejer.', ru: 'ИИ — HR-менеджер международной компании.', en: 'The AI is an HR manager at an international company.' },
    opener: 'Good afternoon, and thanks for coming in. Could you start by telling me a little about yourself?',
    followUps: [
      'What attracted you to this position?',
      'Tell me about a time you solved a difficult problem at work or university.',
      'How do you handle deadlines when several tasks arrive at once?',
      'What would your previous colleagues say is your biggest strength?',
      'Where do you see yourself in three years?',
      'Do you have any questions for us?',
    ],
    phrases: ['I’m particularly interested in…', 'One example that comes to mind is…', 'As a result…', 'I learned that…'],
  },
  {
    id: 'travel',
    icon: 'plane',
    level: 'A2–B1',
    title: { uz: 'Sayohat: aeroport va mehmonxona', ru: 'Путешествие: аэропорт и отель', en: 'Travel: airport and hotel' },
    role: { uz: 'AI — mehmonxona ma’muri. Xona band qilinganini tekshiring.', ru: 'ИИ — администратор отеля. Проверьте своё бронирование.', en: 'The AI is a hotel receptionist. Check your booking.' },
    opener: 'Good evening, welcome to the Riverside Hotel. Do you have a reservation with us?',
    followUps: [
      'Could I see your passport, please? How many nights are you staying?',
      'Would you like a room with a city view or a quiet room at the back?',
      'Breakfast is from seven to ten. Do you have any dietary requirements?',
      'Is there anything else I can help you with, like a taxi to the airport?',
      'Lovely. Is this your first time in the city?',
    ],
    phrases: ['I booked a room for…', 'Could you tell me…?', 'Is it possible to…?', 'Thank you, that’s very helpful.'],
  },
  {
    id: 'university',
    icon: 'cap',
    level: 'B1–B2',
    title: { uz: 'Universitet: o‘qituvchi bilan suhbat', ru: 'Университет: разговор с преподавателем', en: 'University: talking to a tutor' },
    role: { uz: 'AI — universitet o‘qituvchisi. Kurs ishingizni muhokama qiling.', ru: 'ИИ — преподаватель. Обсудите вашу курсовую работу.', en: 'The AI is a university tutor. Discuss your coursework.' },
    opener: 'Come in! You wanted to talk about your research project. What topic have you chosen?',
    followUps: [
      'Why did you choose that topic?',
      'What sources are you planning to use?',
      'What is the main difficulty so far?',
      'How will you check that your conclusions are fair?',
      'What is your plan for the next two weeks?',
    ],
    phrases: ['My main question is…', 'I’m planning to…', 'The difficulty is that…', 'Could you clarify…?'],
  },
  {
    id: 'ielts-part1',
    icon: 'exam',
    level: 'IELTS',
    title: { uz: 'IELTS Speaking 1-qism', ru: 'IELTS Speaking, часть 1', en: 'IELTS Speaking Part 1' },
    role: { uz: 'AI imtihonchi kundalik mavzularda savol beradi.', ru: 'ИИ-экзаменатор задаёт вопросы на бытовые темы.', en: 'An AI examiner asks questions on familiar topics.' },
    opener: 'Let’s talk about where you live. Do you live in a house or an apartment?',
    followUps: [
      'What do you like most about your neighbourhood?',
      'Is there anything you would like to change about it?',
      'Let’s move on to free time. What do you usually do at weekends?',
      'Did you do the same things when you were a child?',
      'Do you prefer spending free time alone or with others? Why?',
    ],
    phrases: ['Well, actually…', 'The main reason is…', 'When I was younger…', 'I’d say that…'],
  },
  {
    id: 'debate',
    icon: 'people',
    level: 'B2–C1',
    title: { uz: 'Munozara: kelajak shaharlari', ru: 'Дискуссия: города будущего', en: 'Debate: cities of the future' },
    role: { uz: 'Talabalar forumida shahar transporti haqida bahslashasiz.', ru: 'На студенческом форуме вы спорите о городском транспорте.', en: 'At a student forum you debate how to improve city transport.' },
    opener: 'Should cities spend more on public transport or on roads? What’s your position?',
    followUps: [
      'What would be the strongest argument against your view?',
      'How would your plan affect people living outside the city?',
      'Can you think of a city that does this well?',
      'Who should pay for it — taxpayers or users?',
      'If you had to compromise, what would you accept?',
    ],
    phrases: ['In the long run…', 'Whereas…', 'One limitation is…', 'That’s a fair point, but…'],
  },
]

/** Pronunciation targets. Phonemes chosen for typical difficulties of Uzbek and Russian speakers (AS-06). */
export const PRONUNCIATION: { phoneme: string; words: string[]; confusions: Record<string, string[]>; tip: L10n }[] = [
  {
    phoneme: 'θ',
    words: ['think', 'three', 'thank', 'month', 'healthy'],
    confusions: { think: ['sink', 'tink', 'fink'], three: ['tree', 'free', 'sree'], thank: ['tank', 'sank'], month: ['mons', 'monts'], healthy: ['helsy', 'healty'] },
    tip: {
      uz: 'Til uchini yuqori tishlar orasiga yengil qo‘ying va havoni puflang. /s/ yoki /t/ demang.',
      ru: 'Кончик языка слегка между зубами, выдыхайте воздух. Не заменяйте на /s/ или /t/.',
      en: 'Put the tip of your tongue lightly between your teeth and blow air. Don’t replace it with /s/ or /t/.',
    },
  },
  {
    phoneme: 'ð',
    words: ['this', 'mother', 'weather', 'they', 'breathe'],
    confusions: { this: ['dis', 'zis'], mother: ['moder', 'mozer'], weather: ['wezzer', 'wedder'], they: ['day', 'zey'], breathe: ['breed', 'breeze'] },
    tip: {
      uz: 'Til tishlar orasida, lekin ovoz bilan (tomoq titraydi). /d/ yoki /z/ ga aylantirmang.',
      ru: 'Язык между зубами, но со звонкостью (горло вибрирует). Не превращайте в /d/ или /z/.',
      en: 'Tongue between the teeth, but voiced (your throat vibrates). Don’t turn it into /d/ or /z/.',
    },
  },
  {
    phoneme: 'w',
    words: ['west', 'wine', 'wet', 'world', 'week'],
    confusions: { west: ['vest'], wine: ['vine'], wet: ['vet'], world: ['vorld'], week: ['veek'] },
    tip: {
      uz: 'Lablarni dumaloq qilib oldinga cho‘zing. Pastki labni tishga tegizmang — aks holda /v/ chiqadi.',
      ru: 'Округлите губы и вытяните вперёд. Не касайтесь нижней губой зубов — иначе получится /v/.',
      en: 'Round your lips and push them forward. Don’t touch your teeth with your lower lip, or it becomes /v/.',
    },
  },
  {
    phoneme: 'æ',
    words: ['cat', 'bad', 'man', 'apple', 'black'],
    confusions: { cat: ['cut', 'cet'], bad: ['bed', 'bud'], man: ['men'], apple: ['epple'], black: ['block', 'bleck'] },
    tip: {
      uz: 'Og‘izni keng oching, jag‘ni pastga tushiring. /e/ va /ʌ/ orasidagi ochiq tovush.',
      ru: 'Широко откройте рот, опустите челюсть. Открытый звук между /e/ и /ʌ/.',
      en: 'Open your mouth wide and drop your jaw. It is an open sound between /e/ and /ʌ/.',
    },
  },
  {
    phoneme: 'iː / ɪ',
    words: ['ship', 'sheep', 'live', 'leave', 'fill'],
    confusions: { ship: ['sheep'], sheep: ['ship'], live: ['leave'], leave: ['live'], fill: ['feel'] },
    tip: {
      uz: '/iː/ cho‘ziq va tarang, /ɪ/ qisqa va bo‘sh. Juft so‘zlarni ketma-ket aytib mashq qiling.',
      ru: '/iː/ долгий и напряжённый, /ɪ/ короткий и расслабленный. Тренируйтесь на парах слов.',
      en: '/iː/ is long and tense, /ɪ/ is short and relaxed. Practise the pairs one after another.',
    },
  },
  {
    phoneme: 'ŋ',
    words: ['sing', 'long', 'thinking', 'young', 'morning'],
    confusions: { sing: ['sin', 'sink'], long: ['lon', 'lonk'], thinking: ['thinkin', 'sinking'], young: ['yun', 'yunk'], morning: ['mornin'] },
    tip: {
      uz: 'Tilning orqa qismi tanglayga tegadi, havo burundan chiqadi. Oxiriga /g/ yoki /k/ qo‘shmang.',
      ru: 'Задняя часть языка касается нёба, воздух выходит через нос. Не добавляйте /g/ или /k/ в конце.',
      en: 'The back of the tongue touches the soft palate and air goes through the nose. Don’t add /g/ or /k/.',
    },
  },
]

/** Conversation cards for live calls (AI-10). English by design. */
export const TOPICS: { theme: string; prompt: string; helpers: string[] }[] = [
  { theme: 'Technology in education', prompt: 'Has technology made learning easier or more distracting? Share one example each.', helpers: ['In my experience…', 'One downside is…', 'What about you?'] },
  { theme: 'Culture', prompt: 'Which custom from your country would you teach a visitor? Then ask your partner the same.', helpers: ['In my country we…', 'It’s usually done when…', 'Do you have something similar?'] },
  { theme: 'Food', prompt: 'Describe a meal that reminds you of home. How is it made?', helpers: ['It’s made with…', 'My grandmother used to…', 'Have you ever tried…?'] },
  { theme: 'Work and study', prompt: 'What skill do you want to learn this year, and why?', helpers: ['I’ve always wanted to…', 'The reason is…', 'How do you usually learn new things?'] },
  { theme: 'Cities', prompt: 'Plan a perfect weekend in your city for your partner.', helpers: ['First, I’d take you to…', 'After that…', 'What would you show me in your city?'] },
  { theme: 'Discussion', prompt: 'Should schools teach practical repair skills? Discuss a benefit and a drawback.', helpers: ['On the one hand…', 'On the other hand…', 'Do you agree?'] },
]

/** Demo partners for the mock matching service. Real partners come from /ws/match/. */
export const DEMO_PARTNERS: Partner[] = [
  { id: 'p-mateo', name: 'Mateo', country: 'AR', flag: '🇦🇷', level: 'B2', goal: 'ielts', interests: ['technology', 'sport', 'travel'], l1: 'es', trustLevel: 'T2' },
  { id: 'p-yuna', name: 'Yuna', country: 'KR', flag: '🇰🇷', level: 'B1', goal: 'work', interests: ['art', 'food', 'music'], l1: 'ko', trustLevel: 'T1' },
  { id: 'p-amira', name: 'Amira', country: 'EG', flag: '🇪🇬', level: 'B2', goal: 'study', interests: ['books', 'science', 'technology'], l1: 'ar', trustLevel: 'T2' },
  { id: 'p-lucas', name: 'Lucas', country: 'BR', flag: '🇧🇷', level: 'C1', goal: 'conversation', interests: ['travel', 'food', 'movies'], l1: 'pt', trustLevel: 'T3' },
  { id: 'p-arjun', name: 'Arjun', country: 'IN', flag: '🇮🇳', level: 'B1', goal: 'ielts', interests: ['sport', 'technology', 'music'], l1: 'hi', trustLevel: 'T1' },
]

/** Lines the demo partner says during a mock call (shown as captions). */
export const DEMO_PARTNER_LINES = [
  'Hi! Nice to meet you. Where are you calling from?',
  'Oh, cool! I’ve never been there. What is it like?',
  'Interesting. For me, technology helps, but I get distracted by my phone.',
  'What do you usually do to stay focused when you study?',
  'That’s a good idea. I might try it this week.',
  'Are you preparing for IELTS too? Which part is hardest for you?',
]

/** Starter vocabulary from speaking topics. */
export const STARTER_VOCAB: { term: string; example: string }[] = [
  { term: 'within walking distance', example: 'The park is within walking distance of my flat.' },
  { term: 'unexpectedly', example: 'We unexpectedly missed our stop and explored a new town.' },
  { term: 'looking back', example: 'Looking back, that trip changed how I travel.' },
  { term: 'in the long run', example: 'In the long run, reliable buses save money.' },
  { term: 'whereas', example: 'Cities need buses, whereas villages need roads.' },
  { term: 'one limitation is', example: 'One limitation is that the study was very small.' },
  { term: 'to be honest', example: 'To be honest, I prefer studying in the morning.' },
  { term: 'take turns', example: 'We take turns choosing the topic.' },
]

/** Scheduled "speaking hours" (F-7.7, FB-08). Times are Tashkent (UTC+5). */
export const SPEAKING_HOURS = [
  { start: '13:00', end: '14:00' },
  { start: '21:00', end: '22:30' },
]

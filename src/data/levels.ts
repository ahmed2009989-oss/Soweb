import type { LevelGameMode, MainLevelConfig, MiniGameType } from '../types';

export const STATIONS_PER_LEVEL = 10;
export const QUESTIONS_PER_STATION = 20;

export const MINI_GAME_LABELS: Record<MiniGameType, string> = {
  archery: 'القوس والسهم',
  volleyball: 'الكرة الطائرة',
  basket: 'سلة الإجابات',
  car_race: 'سباق السيارات',
  balloon_dart: 'بالونات السماء',
  fishing: 'صائد اللآلئ',
  rocket_sky: 'الرحلة الفضائية',
};

export const LEVEL_MODE_LABELS: Record<LevelGameMode, string> = {
  ...MINI_GAME_LABELS,
  mixed: 'تحدي الألعاب المتنوعة',
};

export const MINI_GAME_HINTS: Record<MiniGameType, string> = {
  archery: 'اسحب الوتر للخلف وصوّب نحو اللوحة الصحيحة، ثم أطلق السهم',
  volleyball: 'انقر أو اسحب الكرة ذات الإجابة الصحيحة لإرسالها فوق الشبكة نحو الهدف',
  basket: 'حرّك السلة يمينًا ويسارًا باللمس أو الفأرة أو الأسهم لالتقاط الكرة الصحيحة',
  car_race: 'وجّه السيارة إلى المسار الذي يحمل الإجابة الصحيحة، أو انقر المسار للانطلاق السريع',
  balloon_dart: 'صوّب وأطلق السهم نحو البالون الذي يحمل الإجابة الصحيحة',
  fishing: 'حرّك القارب يمينًا ويسارًا ثم انقر لإنزال الصنارة والتقاط اللؤلؤة الصحيحة',
  rocket_sky: 'وجّه المركبة نحو البوابة النجمية التي تحمل الإجابة الصحيحة',
};

export const ALL_MINI_GAMES: MiniGameType[] = [
  'archery',
  'car_race',
  'balloon_dart',
  'fishing',
  'basket',
  'volleyball',
  'rocket_sky',
];

export const MAIN_LEVELS: MainLevelConfig[] = [
  // المرحلة الأولى: مبتدئ (١ - ٥)
  {
    id: 1,
    title: 'بوابة التوحيد والأركان',
    subtitle: 'أساسيات الإيمان والإسلام وبداية الطريق',
    tier: 'beginner',
    tierLabel: 'مبتدئ',
    gameMode: 'mixed',
    focusCategories: ['العقيدة', 'الفقه والعبادات', 'الآداب والأخلاق'],
  },
  {
    id: 2,
    title: 'طريق الطهارة والوضوء',
    subtitle: 'أحكام النظافة والوضوء والاستعداد للصلاة',
    tier: 'beginner',
    tierLabel: 'مبتدئ',
    gameMode: 'mixed',
    focusCategories: ['الفقه والعبادات', 'العقيدة', 'الآداب والأخلاق'],
  },
  {
    id: 3,
    title: 'عمود الدين: الصلاة',
    subtitle: 'أوقات الصلوات وركعاتها وأركانها الأساسية',
    tier: 'beginner',
    tierLabel: 'مبتدئ',
    gameMode: 'mixed',
    focusCategories: ['الفقه والعبادات', 'العقيدة', 'السيرة النبوية'],
  },
  {
    id: 4,
    title: 'آداب المسلم وأذكاره',
    subtitle: 'الأذكار اليومية وآداب الطعام والاستئذان',
    tier: 'beginner',
    tierLabel: 'مبتدئ',
    gameMode: 'mixed',
    focusCategories: ['الآداب والأخلاق', 'العقيدة', 'القرآن الكريم'],
  },
  {
    id: 5,
    title: 'بدايات السيرة النبوية',
    subtitle: 'مولد النبي ﷺ ونشأته ونزول الوحي في مكة',
    tier: 'beginner',
    tierLabel: 'مبتدئ',
    gameMode: 'mixed',
    focusCategories: ['السيرة النبوية', 'القرآن الكريم', 'العقيدة'],
  },

  // المرحلة الثانية: متوسط (٦ - ١٠)
  {
    id: 6,
    title: 'رياض القرآن الكريم',
    subtitle: 'السور المكية والمدنية وآيات الفضل والأجزاء',
    tier: 'intermediate',
    tierLabel: 'متوسط',
    gameMode: 'mixed',
    focusCategories: ['القرآن الكريم', 'العقيدة', 'السيرة النبوية'],
  },
  {
    id: 7,
    title: 'فقه الصيام والزكاة',
    subtitle: 'أركان الصيام ومبطلاته ومصارف الزكاة',
    tier: 'intermediate',
    tierLabel: 'متوسط',
    gameMode: 'mixed',
    focusCategories: ['الفقه والعبادات', 'الآداب والأخلاق', 'العقيدة'],
  },
  {
    id: 8,
    title: 'الهجرة وبناء المدينة',
    subtitle: 'رحلة الهجرة والمسجد النبوي والمؤاخاة',
    tier: 'intermediate',
    tierLabel: 'متوسط',
    gameMode: 'mixed',
    focusCategories: ['السيرة النبوية', 'الفقه والعبادات', 'القرآن الكريم'],
  },
  {
    id: 9,
    title: 'الملائكة والكتب والرسل',
    subtitle: 'أركان الإيمان الغيبية ومعرفة الأنبياء',
    tier: 'intermediate',
    tierLabel: 'متوسط',
    gameMode: 'mixed',
    focusCategories: ['العقيدة', 'القرآن الكريم', 'السيرة النبوية'],
  },
  {
    id: 10,
    title: 'محطة المنتصف الشاملة',
    subtitle: 'مراجعة متنوعة لما تعلّمته في العقيدة والفقه والسيرة',
    tier: 'intermediate',
    tierLabel: 'متوسط',
    gameMode: 'mixed',
    focusCategories: ['العقيدة', 'الفقه والعبادات', 'السيرة النبوية', 'القرآن الكريم', 'الآداب والأخلاق'],
  },

  // المرحلة الثالثة: شاطر (١١ - ١٥)
  {
    id: 11,
    title: 'رحلة الحج والعمرة',
    subtitle: 'المواقيت والإحرام والطواف والسعي والوقوف بعرفة',
    tier: 'advanced',
    tierLabel: 'شاطر',
    gameMode: 'mixed',
    focusCategories: ['الفقه والعبادات', 'السيرة النبوية', 'العقيدة'],
  },
  {
    id: 12,
    title: 'غزوات المصطفى ﷺ',
    subtitle: 'من بدر وأحد والخندق إلى صلح الحديبية',
    tier: 'advanced',
    tierLabel: 'شاطر',
    gameMode: 'mixed',
    focusCategories: ['السيرة النبوية', 'القرآن الكريم', 'الفقه والعبادات'],
  },
  {
    id: 13,
    title: 'الصحابة وشمائل النبوة',
    subtitle: 'العشرة المبشرون وأمهات المؤمنين وهدي النبي ﷺ',
    tier: 'advanced',
    tierLabel: 'شاطر',
    gameMode: 'mixed',
    focusCategories: ['السيرة النبوية', 'الآداب والأخلاق', 'العقيدة'],
  },
  {
    id: 14,
    title: 'أسماء الله واليوم الآخر',
    subtitle: 'معاني الأسماء الحسنى وأحداث الآخرة والقدر',
    tier: 'advanced',
    tierLabel: 'شاطر',
    gameMode: 'mixed',
    focusCategories: ['العقيدة', 'القرآن الكريم', 'الآداب والأخلاق'],
  },
  {
    id: 15,
    title: 'المعاملات والحقوق في الإسلام',
    subtitle: 'البر والصلة والبيع الحلال والأمانة والصدق',
    tier: 'advanced',
    tierLabel: 'شاطر',
    gameMode: 'mixed',
    focusCategories: ['الفقه والعبادات', 'الآداب والأخلاق', 'السيرة النبوية'],
  },

  // المرحلة الرابعة: متقن (١٦ - ٢٠)
  {
    id: 16,
    title: 'كنوز من علوم القرآن',
    subtitle: 'أسباب النزول والناسخ والمنسوخ وموضوعات السور',
    tier: 'master',
    tierLabel: 'متقن',
    gameMode: 'mixed',
    focusCategories: ['القرآن الكريم', 'العقيدة', 'السيرة النبوية'],
  },
  {
    id: 17,
    title: 'قصص الأنبياء في الكتاب',
    subtitle: 'مواقف أولي العزم والدعوة والصبر على الابتلاء',
    tier: 'master',
    tierLabel: 'متقن',
    gameMode: 'mixed',
    focusCategories: ['القرآن الكريم', 'العقيدة', 'الآداب والأخلاق'],
  },
  {
    id: 18,
    title: 'دقائق الفقه والسنن',
    subtitle: 'صلاة الكسوف والاستسقاء وسجود السهو وأحكام السفر',
    tier: 'master',
    tierLabel: 'متقن',
    gameMode: 'mixed',
    focusCategories: ['الفقه والعبادات', 'العقيدة', 'الآداب والأخلاق'],
  },
  {
    id: 19,
    title: 'الفتح المبين والخلفاء',
    subtitle: 'فتح مكة وحجة الوداع وخلافة الراشدين',
    tier: 'master',
    tierLabel: 'متقن',
    gameMode: 'mixed',
    focusCategories: ['السيرة النبوية', 'الفقه والعبادات', 'العقيدة'],
  },
  {
    id: 20,
    title: 'قمة التمكّن الشامل',
    subtitle: 'التحدي النهائي الجامع لكل العلوم والألعاب السبع',
    tier: 'master',
    tierLabel: 'متقن',
    gameMode: 'mixed',
    focusCategories: ['العقيدة', 'الفقه والعبادات', 'السيرة النبوية', 'القرآن الكريم', 'الآداب والأخلاق'],
  },
];

export const STATION_NAMES = [
  'المحطة الأولى',
  'المحطة الثانية',
  'المحطة الثالثة',
  'المحطة الرابعة',
  'المحطة الخامسة',
  'المحطة السادسة',
  'المحطة السابعة',
  'المحطة الثامنة',
  'المحطة التاسعة',
  'المحطة العاشرة',
];

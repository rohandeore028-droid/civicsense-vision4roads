const SCRIPT_DETECTORS = [
  { name: 'Kannada', code: 'kn-IN', regex: /[\u0C80-\u0CFF]/g },
  { name: 'Tamil', code: 'ta-IN', regex: /[\u0B80-\u0BFF]/g },
  { name: 'Telugu', code: 'te-IN', regex: /[\u0C00-\u0C7F]/g },
  { name: 'Bengali', code: 'bn-IN', regex: /[\u0980-\u09FF]/g },
  { name: 'Gujarati', code: 'gu-IN', regex: /[\u0A80-\u0AFF]/g },
  { name: 'Malayalam', code: 'ml-IN', regex: /[\u0D00-\u0D7F]/g },
  { name: 'Punjabi', code: 'pa-IN', regex: /[\u0A00-\u0A7F]/g },
  { name: 'Odia', code: 'or-IN', regex: /[\u0B00-\u0B7F]/g },
  { name: 'Urdu', code: 'ur-IN', regex: /[\u0600-\u06FF]/g },
];

const MARATHI_MARKERS = ['आहे', 'नाही', 'येथे', 'रस्ता', 'खड्डा', 'पाणी', 'कचरा', 'झाले', 'माहिती', 'कृपया'];
const HINGLISH_MARKERS = [
  'gaddha',
  'sadak',
  'kachra',
  'paani',
  'pani',
  'khamba',
  'bijli',
  'ped',
  'yahan',
  'rasta',
  'nala',
  'bahut',
  'jaldi',
  'khatra',
  'toota',
  'gir',
];

const CIVIC_CONCEPTS = [
  {
    tag: 'Road / Pothole Hazard',
    terms: ['pothole', 'road', 'crack', 'damaged', 'गड्ढा', 'सड़क', 'खड्डा', 'रस्ता', 'गुंडी', 'ರಸ್ತೆ', 'ಗುಂಡಿ', 'சாலை', 'குழி', 'రోడ్డు', 'గుంత', 'gaddha', 'sadak', 'rasta'],
  },
  {
    tag: 'Traffic Disruption',
    terms: ['traffic', 'jam', 'blocked', 'blocking', 'parking', 'accident', 'ट्रैफिक', 'जाम', 'वाहतूक', 'ಟ್ರಾಫಿಕ್', 'போக்குவரத்து', 'ట్రాఫిక్', 'jam', 'ruka'],
  },
  {
    tag: 'Waterlogging / Drainage',
    terms: ['water', 'flood', 'drain', 'rain', 'sewage', 'पानी', 'पाणी', 'जलभराव', 'ನೀರು', 'தண்ணீர்', 'నీరు', 'paani', 'pani', 'nala'],
  },
  {
    tag: 'Electrical / Wire Danger',
    terms: ['electric', 'wire', 'pole', 'shock', 'spark', 'cable', 'बिजली', 'तार', 'खंभा', 'वीज', 'ವಿದ್ಯುತ್', 'மின்சாரம்', 'కరెంట్', 'bijli', 'khamba'],
  },
  {
    tag: 'Sanitation / Waste',
    terms: ['garbage', 'trash', 'litter', 'smell', 'waste', 'dead', 'कचरा', 'गंदगी', 'कचरा', 'ಕಸ', 'குப்பை', 'చెత్త', 'kachra'],
  },
  {
    tag: 'Urgent Attention',
    terms: ['urgent', 'danger', 'emergency', 'critical', 'immediately', 'school', 'hospital', 'खतरा', 'तुरंत', 'धोका', 'ಅಪಾಯ', 'ஆபத்து', 'ప్రమాదం', 'khatra', 'jaldi'],
  },
];

const CLASS_TEXT_RULES = [
  {
    classId: 1,
    className: 'Pothole Issues',
    terms: ['pothole', 'potholes', 'pot hole', 'गड्ढा', 'गड्ढे', 'खड्डा', 'खड्डे', 'ಗುಂಡಿ', 'குழி', 'గుంత', 'ખાડો', 'gaddha', 'khadda'],
  },
  {
    classId: 0,
    className: 'Damaged Road issues',
    terms: ['damaged road', 'broken road', 'bad road', 'road crack', 'asphalt', 'सड़क खराब', 'टूटी सड़क', 'रस्ता खराब', 'ರಸ್ತೆ ಹಾಳಾಗಿದೆ', 'ಸಾலை சேதம்', 'sadak', 'rasta kharab'],
  },
  {
    classId: 4,
    className: 'Fallen trees',
    terms: [
      'fallen tree',
      'tree fell',
      'tree fallen',
      'tree down',
      'tree branch',
      'branch',
      'tree',
      'trees',
      'uprooted',
      'पेड़',
      'पेड़ गिरा',
      'झाड',
      'झाड पडले',
      'ಮರ',
      'ಮರ ಬಿದ್ದಿದೆ',
      'மரம்',
      'மரம் விழுந்தது',
      'చెట్టు',
      'చెట్టు పడింది',
      'ped',
      'ped gira',
    ],
  },
  {
    classId: 9,
    className: 'Damaged Electric wires and poles',
    terms: ['electric', 'wire', 'pole', 'spark', 'cable', 'streetlight', 'बिजली', 'तार', 'खंभा', 'वीज', 'ವಿದ್ಯುತ್', 'மின்சாரம்', 'కరెంట్', 'bijli', 'khamba'],
  },
  {
    classId: 5,
    className: 'Littering/Garbage on Public Places',
    terms: ['garbage', 'trash', 'litter', 'dump', 'rubbish', 'waste', 'कचरा', 'गंदगी', 'ಕಸ', 'குப்பை', 'చెత్త', 'કચરો', 'kachra'],
  },
  {
    classId: 3,
    className: 'Broken Road Sign Issues',
    terms: ['road sign', 'signboard', 'traffic sign', 'signal', 'broken sign', 'बोर्ड', 'साइन', 'फलक'],
  },
  {
    classId: 2,
    className: 'Illegal Parking Issues',
    terms: ['illegal parking', 'wrong parking', 'parked', 'no parking', 'पार्किंग', 'गाड़ी खड़ी'],
  },
  {
    classId: 6,
    className: 'Vandalism Issues',
    terms: ['vandalism', 'graffiti', 'defaced', 'broken bench', 'तोड़फोड़'],
  },
  {
    classId: 7,
    className: 'Dead Animal Pollution',
    terms: ['dead animal', 'dead dog', 'carcass', 'मरा हुआ जानवर', 'मृत प्राणी'],
  },
  {
    classId: 8,
    className: 'Damaged concrete structures',
    terms: ['concrete', 'wall collapse', 'bridge', 'footpath', 'divider', 'पूल', 'दीवार', 'फुटपाथ'],
  },
];

export function inferClassFromText(rawText = '') {
  const text = String(rawText || '').trim();
  if (!text) return null;
  const lower = text.toLowerCase();

  let best = null;
  for (const rule of CLASS_TEXT_RULES) {
    const hits = rule.terms.filter((t) => lower.includes(t) || text.includes(t)).length;
    if (hits > 0 && (!best || hits > best.hits)) {
      best = { classId: rule.classId, className: rule.className, hits };
    }
  }
  return best;
}

export function analyzeIndianDescription(rawText = '') {
  const text = String(rawText || '').trim();
  if (!text) {
    return {
      detectedLanguage: 'English (India)',
      languageCode: 'en-IN',
      script: 'Latin',
      confidence: 0,
      tags: [],
    };
  }

  let detectedLanguage = 'English (India)';
  let languageCode = 'en-IN';
  let script = 'Latin';
  let confidence = 0.88;

  // Check Devanagari first (Hindi vs Marathi)
  const devanagariMatches = text.match(/[\u0900-\u097F]/g) || [];
  let bestCount = devanagariMatches.length;

  if (bestCount > 0) {
    script = 'Devanagari';
    const isMarathi = MARATHI_MARKERS.some((w) => text.includes(w));
    detectedLanguage = isMarathi ? 'Marathi' : 'Hindi';
    languageCode = isMarathi ? 'mr-IN' : 'hi-IN';
    confidence = 0.96;
  }

  // Check other Indic scripts
  for (const det of SCRIPT_DETECTORS) {
    const matches = text.match(det.regex) || [];
    if (matches.length > bestCount) {
      bestCount = matches.length;
      detectedLanguage = det.name;
      languageCode = det.code;
      script = det.name;
      confidence = 0.97;
    }
  }

  // If Latin script, check for Hinglish / Romanized Indian terms
  const lower = text.toLowerCase();
  if (bestCount === 0) {
    const hinglishHits = HINGLISH_MARKERS.filter((w) =>
      new RegExp(`\\b${w}\\b`, 'i').test(lower)
    );
    if (hinglishHits.length > 0) {
      detectedLanguage = 'Hinglish (Romanized Indian)';
      languageCode = 'hi-Latn';
      script = 'Latin';
      confidence = 0.91;
    }
  }

  // Extract civic NLP tags
  const tags = [];
  for (const concept of CIVIC_CONCEPTS) {
    if (concept.terms.some((t) => lower.includes(t) || text.includes(t))) {
      tags.push(concept.tag);
    }
  }

  return {
    detectedLanguage,
    languageCode,
    script,
    confidence,
    tags,
  };
}

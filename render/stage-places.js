// Places a story can happen in (drawn in three/places.js). words: how a script may call it, in English and Nepali.
export const PLACES = {
  home: { title: 'Home', words: /\b(?:home|house|living|inside|sitting room)\b|घर|कोठा|बैठक/iu },
  kitchen: { title: 'Kitchen', words: /\bkitchen\b|भान्सा|भान्छा|चुलो/iu },
  bedroom: { title: 'Bedroom', words: /\bbed ?room|\bbed\b|\bnight\b|सुत्ने|ओछ्यान|राति|रात\b/iu },
  village: { title: 'Village', words: /\bvillage|\bhills?\b|\boutside\b|\boutdoors?\b|गाउँ|गाउं|डाँडा|बाहिर/iu },
  mountains: { title: 'Mountains', words: /mountain|himal|\bsnow|हिमाल|हिउँ|पहाड/iu },
  farm: { title: 'Farm', words: /\bfarm|\bfield\b|खेत|बारी|करेसा/iu },
  street: { title: 'City street', words: /street|\bcity\b|\btown\b|\broad\b|सहर|शहर|सडक|बाटो|टोल/iu },
  market: { title: 'Market', words: /market|bazaa?r|बजार|हाट/iu },
  shop: { title: 'Shop', words: /\bshop|\bstore\b|पसल/iu },
  school: { title: 'Classroom', words: /school|class|विद्यालय|स्कुल|स्कूल|कक्षा/iu },
  hospital: { title: 'Hospital', words: /hospital|clinic|\bward\b|health post|अस्पताल|क्लिनिक|स्वास्थ्य चौकी/iu },
  office: { title: 'Office', words: /office|\bwork\b|अफिस|कार्यालय/iu },
  temple: { title: 'Temple', words: /temple|mandir|मन्दिर/iu },
  park: { title: 'Park', words: /\bpark\b|garden|forest|playground|पार्क|बगैंचा|जङ्गल|जंगल|चौर/iu },
  airport: { title: 'Airport', words: /airport|विमानस्थल|एयरपोर्ट/iu },
};
export const placeOf = (text) => Object.keys(PLACES).find((k) => k === String(text).trim().toLowerCase()) ?? Object.keys(PLACES).find((k) => PLACES[k].words.test(text)) ?? null;

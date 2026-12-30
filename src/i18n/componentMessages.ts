// src/i18n/componentMessages.ts
import type { Locale } from './locales';

export interface NavMessages {
  offerings: string;
  privateConsultation: string;
  darsanam: string;
  nagaVidya: string;
  satsang: string;
  poojas: string;
  poojaRequest: string;
  materials: string;
  about: string;
  team: string;
  contact: string;
  more: string;
}

const nav: Record<Locale, NavMessages> = {
  en: {
    offerings: 'Offerings',
    privateConsultation: 'Private Consultation',
    darsanam: 'Athmeeya Darsanam',
    nagaVidya: 'Naaga Vidya',
    satsang: 'Satsang',
    poojas: 'Poojas & Homams', poojaRequest: 'Pooja Request', materials: 'Pooja Materials',
    about: 'About',
    team: 'Our Team',
    contact: 'Contact',
    more: 'More',
  },
  ml: { offerings: 'സേവനങ്ങൾ', privateConsultation: 'സ്വകാര്യ കൂടിയാലോചന', darsanam: 'ആത്മീയ ദർശനം', nagaVidya: 'നാഗ വിദ്യ', satsang: 'സത്സംഗം', poojas: 'പൂജകളും ഹോമങ്ങളും', poojaRequest: 'പൂജാ അപേക്ഷ', materials: 'പൂജാ സാമഗ്രികൾ', about: 'ഞങ്ങളെക്കുറിച്ച്', team: 'ഞങ്ങളുടെ ടീം', contact: 'ബന്ധപ്പെടുക', more: 'കൂടുതൽ' },
  ta: { offerings: 'சேவைகள்', privateConsultation: 'தனிப்பட்ட ஆலோசனை', darsanam: 'ஆத்மீய தரிசனம்', nagaVidya: 'நாக வித்யா', satsang: 'சத்சங்கம்', poojas: 'பூஜைகள் & ஹோமங்கள்', poojaRequest: 'பூஜை கோரிக்கை', materials: 'பூஜை பொருட்கள்', about: 'எங்களைப் பற்றி', team: 'எங்கள் குழு', contact: 'தொடர்பு', more: 'மேலும்' },
  te: { offerings: 'సేవలు', privateConsultation: 'వ్యక్తిగత సంప్రదింపు', darsanam: 'ఆత్మీయ దర్శనం', nagaVidya: 'నాగ విద్య', satsang: 'సత్సంగం', poojas: 'పూజలు & హోమాలు', poojaRequest: 'పూజ అభ్యర్థన', materials: 'పూజా సామగ్రి', about: 'మా గురించి', team: 'మా బృందం', contact: 'సంప్రదించండి', more: 'మరిన్ని' },
  kn: { offerings: 'ಸೇವೆಗಳು', privateConsultation: 'ಖಾಸಗಿ ಸಮಾಲೋಚನೆ', darsanam: 'ಆತ್ಮೀಯ ದರ್ಶನಂ', nagaVidya: 'ನಾಗ ವಿದ್ಯಾ', satsang: 'ಸತ್ಸಂಗ', poojas: 'ಪೂಜೆಗಳು & ಹೋಮಗಳು', poojaRequest: 'ಪೂಜಾ ವಿನಂತಿ', materials: 'ಪೂಜಾ ಸಾಮಗ್ರಿ', about: 'ನಮ್ಮ ಬಗ್ಗೆ', team: 'ನಮ್ಮ ತಂಡ', contact: 'ಸಂಪರ್ಕಿಸಿ', more: 'ಇನ್ನಷ್ಟು' },
  hi: { offerings: 'Offerings', privateConsultation: 'Private Consultation', darsanam: 'Athmeeya Darsanam', nagaVidya: 'Naaga Vidya', satsang: 'Satsang', poojas: 'Poojas & Homams', poojaRequest: 'Pooja Request', materials: 'Pooja Materials', about: 'About', team: 'Our Team', contact: 'Contact', more: 'More' },
};

export function tNav(locale: string): NavMessages {
  return nav[(locale as Locale)] ?? nav.en;
}

export interface FooterMessages {
  tagline: string;
  exploreHeading: string;
  foundationHeading: string;
  quickLinks: {
    privateConsultation: string;
    darsanam: string;
    nagaVidya: string;
    satsang: string;
    about: string;
    team: string;
    contact: string;
  };
  rights: string;
}

const footer: Record<Locale, FooterMessages> = {
  en: {
    tagline: 'Reviving the forgotten knowledge of Naaga traditions.',
    exploreHeading: 'Explore',
    foundationHeading: 'Foundation',
    quickLinks: {
      privateConsultation: 'Private Consultation',
      darsanam: 'Athmeeya Darsanam',
      nagaVidya: 'Naaga Vidya',
      satsang: 'Satsang',
      about: 'About',
      team: 'Our Team',
      contact: 'Contact',
    },
    rights: 'All rights reserved.',
  },
  ml: { tagline: 'നാഗ പാരമ്പര്യങ്ങളുടെ വിസ്മൃത ജ്ഞാനത്തെ പുനരുജ്ജീവിപ്പിക്കുന്നു.', exploreHeading: 'പര്യവേക്ഷണം', foundationHeading: 'ഫൗണ്ടേഷൻ', quickLinks: { privateConsultation: 'സ്വകാര്യ കൂടിയാലോചന', darsanam: 'ആത്മീയ ദർശനം', nagaVidya: 'നാഗ വിദ്യ', satsang: 'സത്സംഗം', about: 'ഞങ്ങളെക്കുറിച്ച്', team: 'ഞങ്ങളുടെ ടീം', contact: 'ബന്ധപ്പെടുക' }, rights: 'എല്ലാ അവകാശങ്ങളും സംരക്ഷിതം.' },
  ta: { tagline: 'நாக பாரம்பரியங்களின் மறக்கப்பட்ட ஞானத்தை மீண்டும் உயிர்ப்பிக்கிறோம்.', exploreHeading: 'பக்கங்கள்', foundationHeading: 'அமைப்பு', quickLinks: { privateConsultation: 'தனிப்பட்ட ஆலோசனை', darsanam: 'ஆத்மீய தரிசனம்', nagaVidya: 'நாக வித்யா', satsang: 'சத்சங்கம்', about: 'எங்களைப் பற்றி', team: 'எங்கள் குழு', contact: 'தொடர்பு' }, rights: 'அனைத்து உரிமைகளும் பாதுகாக்கப்பட்டவை.' },
  te: { tagline: 'నాగ సంప్రదాయాల మరుగున పడిన జ్ఞానాన్ని పునరుజ్జీవింపజేస్తున్నాము.', exploreHeading: 'పేజీలు', foundationHeading: 'ఫౌండేషన్', quickLinks: { privateConsultation: 'వ్యక్తిగత సంప్రదింపు', darsanam: 'ఆత్మీయ దర్శనం', nagaVidya: 'నాగ విద్య', satsang: 'సత్సంగం', about: 'మా గురించి', team: 'మా బృందం', contact: 'సంప్రదించండి' }, rights: 'సర్వ హక్కులు సురక్షితం.' },
  kn: { tagline: 'ನಾಗ ಸಂಪ್ರದಾಯಗಳ ಮರೆಯಾದ ಜ್ಞಾನವನ್ನು ಪುನರುಜ್ಜೀವನಗೊಳಿಸುತ್ತಿದ್ದೇವೆ.', exploreHeading: 'ಪುಟಗಳು', foundationHeading: 'ಫೌಂಡೇಶನ್', quickLinks: { privateConsultation: 'ಖಾಸಗಿ ಸಮಾಲೋಚನೆ', darsanam: 'ಆತ್ಮೀಯ ದರ್ಶನಂ', nagaVidya: 'ನಾಗ ವಿದ್ಯಾ', satsang: 'ಸತ್ಸಂಗ', about: 'ನಮ್ಮ ಬಗ್ಗೆ', team: 'ನಮ್ಮ ತಂಡ', contact: 'ಸಂಪರ್ಕಿಸಿ' }, rights: 'ಎಲ್ಲಾ ಹಕ್ಕುಗಳನ್ನು ಕಾಯ್ದಿರಿಸಲಾಗಿದೆ.' },
  hi: { tagline: 'Reviving the forgotten knowledge of Naaga traditions.', exploreHeading: 'Explore', foundationHeading: 'Foundation', quickLinks: { privateConsultation: 'Private Consultation', darsanam: 'Athmeeya Darsanam', nagaVidya: 'Naaga Vidya', satsang: 'Satsang', about: 'About', team: 'Our Team', contact: 'Contact' }, rights: 'All rights reserved.' },
};

export function tFooter(locale: string): FooterMessages {
  return footer[(locale as Locale)] ?? footer.en;
}

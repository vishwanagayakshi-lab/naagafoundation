// Poojas and homams devotees can request, brought over from the Nagayakshi temple's
// Pooja Request form (its special events stay on the temple site). `nameEn` must match
// the temple form's name exactly: the request link uses it to preselect the pooja.
export type PoojaGroup = 'prasnam' | 'protection' | 'blessings' | 'ancestors' | 'home';
export interface Pooja {
  /** Also the id of its materials list. */
  id: string;
  group: PoojaGroup;
  nameEn: string; nameMl: string;
  descEn: string; descMl: string;
  /** Has a full page at /poojas/{id}, with text in src/data/poojaPages. */
  page?: boolean;
}

export const POOJA_GROUPS: { id: PoojaGroup; en: string; ml: string }[] = [
  { id: 'prasnam', en: 'Prasnam & Guidance', ml: 'പ്രശ്നവും മാർഗ്ഗനിർദ്ദേശവും' },
  { id: 'protection', en: 'Protection & Removal of Obstacles', ml: 'സംരക്ഷണവും തടസ്സനിവാരണവും' },
  { id: 'blessings', en: 'Blessings & Wellbeing', ml: 'അനുഗ്രഹവും ക്ഷേമവും' },
  { id: 'ancestors', en: 'Ancestors & Family Deities', ml: 'പിതൃക്കളും കുലദേവതകളും' },
  { id: 'home', en: 'At Your Home', ml: 'നിങ്ങളുടെ വീട്ടിൽ' },
];

export const POOJAS: Pooja[] = [
  { id: 'thamboola-prasnam', group: 'prasnam', nameEn: 'Thamboola Prasnam', nameMl: 'താംബൂല പ്രശ്നം',
    descEn: 'Prasnam with betel leaves to find the cause of problems and the right remedies',
    descMl: 'പ്രശ്നങ്ങളുടെ കാരണവും ശരിയായ പരിഹാരവും കണ്ടെത്താൻ വെറ്റില ഉപയോഗിച്ചുള്ള പ്രശ്നം' },

  { id: 'ganapathi-homam', group: 'protection', nameEn: 'Ganapathi Homam', nameMl: 'ഗണപതി ഹോമം',
    descEn: 'Traditional fire ritual to Lord Ganesha for removing obstacles in life, business, and education. Brings auspicious beginnings and smooth progress.',
    descMl: 'ജീവിതത്തിലും ബിസിനസ്സിലും വിദ്യാഭ്യാസത്തിലുമുള്ള തടസ്സങ്ങൾ നീക്കാൻ ഗണപതി ഭഗവാന് സമർപ്പിക്കുന്ന പാരമ്പര്യ ഹോമം. ശുഭാരംഭങ്ങളും സുഗമമായ പുരോഗതിയും നൽകുന്നു.' },
  { id: 'sudarshana-homam', group: 'protection', nameEn: 'Sudarshana Homam', nameMl: 'സുദർശന ഹോമം',
    descEn: 'Protection and removal of negative influences',
    descMl: 'സംരക്ഷണത്തിനും ദോഷശക്തികൾ അകറ്റാനും' },
  { id: 'jwalamukhi-homam', group: 'protection', nameEn: 'Jwalamukhi Homam', nameMl: 'ജ്വാലാമുഖി ഹോമം',
    descEn: 'To Goddess Jwalamukhi, for protection and strength',
    descMl: 'സംരക്ഷണത്തിനും ശക്തിക്കുമായി ജ്വാലാമുഖി ദേവിക്ക്' },
  { id: 'bagalamukhi-homam', group: 'protection', nameEn: 'Bagalamukhi Homam', nameMl: 'ബഗളാമുഖി ഹോമം',
    descEn: 'For victory over enemies, disputes and legal troubles',
    descMl: 'ശത്രുക്കൾ, തർക്കങ്ങൾ, നിയമപ്രശ്നങ്ങൾ എന്നിവയിൽ വിജയം ലഭിക്കാൻ' },
  { id: 'bhadrakali-homam', group: 'protection', nameEn: 'Bhadrakali Homam', nameMl: 'ഭദ്രകാളി ഹോമം',
    descEn: 'To Goddess Bhadrakali, for protection and courage',
    descMl: 'സംരക്ഷണത്തിനും ധൈര്യത്തിനുമായി ഭദ്രകാളി ദേവിക്ക്' },
  { id: 'maha-chamundi-homam', group: 'protection', nameEn: 'Maha Chamundi Homam', nameMl: 'മഹാ ചാമുണ്ഡി ഹോമം',
    descEn: 'To Goddess Chamundi, for protection from evil forces',
    descMl: 'ദുഷ്ടശക്തികളിൽ നിന്നുള്ള സംരക്ഷണത്തിനായി ചാമുണ്ഡി ദേവിക്ക്' },
  { id: 'panjastra-homam', group: 'protection', nameEn: 'Panjastra Homam', nameMl: 'പഞ്ചാസ്ത്ര ഹോമം', page: true,
    descEn: "Protection through Lord Vishnu's five divine weapons",
    descMl: 'മഹാവിഷ്ണുവിന്റെ അഞ്ച് ദിവ്യായുധങ്ങളിലൂടെയുള്ള സംരക്ഷണം' },
  { id: 'avahana-dahana-homam', group: 'protection', nameEn: 'Avahana Dahana Homam', nameMl: 'ആവാഹന ദഹന ഹോമം',
    descEn: 'As advised by the temple',
    descMl: 'ക്ഷേത്രം നിർദ്ദേശിക്കുന്നതനുസരിച്ച്' },
  { id: 'aavahanam-homam', group: 'protection', nameEn: 'Aavahanam Homam', nameMl: 'ആവാഹന ഹോമം',
    descEn: 'Invocation of the deity for special prayers',
    descMl: 'പ്രത്യേക പ്രാർത്ഥനകൾക്കായി ദേവതയെ ആവാഹിക്കൽ' },

  { id: 'mrityunjaya-homam', group: 'blessings', nameEn: 'Mrityunjaya Homam', nameMl: 'മൃത്യുഞ്ജയ ഹോമം',
    descEn: 'For health, long life and protection',
    descMl: 'ആരോഗ്യത്തിനും ദീർഘായുസ്സിനും സംരക്ഷണത്തിനും' },
  { id: 'shiva-vaishnava-shaktheya-homam', group: 'blessings', nameEn: 'Shaiva Vaishnava Shaktheya Homam', nameMl: 'ശൈവ വൈഷ്ണവ ശാക്തേയ ഹോമം', page: true,
    descEn: 'Combined blessings of Shiva, Vishnu and Shakti',
    descMl: 'ശിവന്റെയും വിഷ്ണുവിന്റെയും ശക്തിയുടെയും സംയുക്ത അനുഗ്രഹം' },
  { id: 'sukrutha-homam', group: 'blessings', nameEn: 'Sukrutha Homam', nameMl: 'സുകൃത ഹോമം',
    descEn: 'For atonement and the gaining of merit (punya)',
    descMl: 'പ്രായശ്ചിത്തത്തിനും പുണ്യം നേടാനും' },

  { id: 'pitru-shanti-homam', group: 'ancestors', nameEn: 'Pitru Shanti Homam', nameMl: 'പിതൃശാന്തി ഹോമം',
    descEn: 'For the peace of departed ancestors',
    descMl: 'മൺമറഞ്ഞ പിതൃക്കളുടെ ശാന്തിക്കായി' },
  { id: 'pancha-kosha-pindam', group: 'ancestors', nameEn: 'Pancha Kosha Pindam', nameMl: 'പഞ്ചകോശ പിണ്ഡം',
    descEn: 'Pinda offering for ancestors, done with Pitru Shanti Homam',
    descMl: 'പിതൃശാന്തി ഹോമത്തോടൊപ്പം പിതൃക്കൾക്കായി നടത്തുന്ന പിണ്ഡസമർപ്പണം' },
  { id: 'kula-deiva-pooja', group: 'ancestors', nameEn: 'Kula Deivam / Dharma Deiva Pooja', nameMl: 'കുലദൈവം / ധർമ്മദൈവ പൂജ',
    descEn: 'Poojas to your family deity',
    descMl: 'നിങ്ങളുടെ കുടുംബദേവതയ്ക്കുള്ള പൂജകൾ' },

  { id: 'home-pooja', group: 'home', nameEn: 'Pooja for Family & Homam at Your Home', nameMl: 'കുടുംബപൂജയും ഹോമവും നിങ്ങളുടെ വീട്ടിൽ',
    descEn: 'Priests perform poojas and homams at your home',
    descMl: 'പുരോഹിതർ നിങ്ങളുടെ വീട്ടിലെത്തി പൂജകളും ഹോമങ്ങളും നടത്തുന്നു' },
  { id: 'griha-pravesham', group: 'home', nameEn: 'Griha Pravesham', nameMl: 'ഗൃഹപ്രവേശം',
    descEn: 'House warming pooja and homam at your new home',
    descMl: 'പുതിയ വീട്ടിലെ ഗൃഹപ്രവേശ പൂജയും ഹോമവും' },
];

/** The temple's request form, in the reader's language. */
export const requestFormUrl = (locale: string) =>
  `https://www.nagayakshi.org/${locale === 'en' ? '' : `${locale}/`}pooja-request`;

/** The temple's request form with this pooja already chosen. */
export const requestUrl = (nameEn?: string | null) =>
  `https://nagayakshi.org/pooja-request?${nameEn ? `homam=${encodeURIComponent(nameEn)}` : 'type=request'}`;

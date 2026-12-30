// Fuller text for the pages of poojas that have no file in poojaPages.
// `published: false` = only a signed-in admin (or localhost) sees the text.
// The first three are live at the owner’s request so that the Kovilakam can read and correct them.
export interface PoojaText {
  about: string[];
  steps: { title: string; body: string }[];
  /** Reasons devotees choose it. */
  forWhom: string[];
  /** Days and occasions. */
  when: string[];
  story: { title: string; body: string[] };
}

export const POOJA_TEXTS: Record<string, { published: boolean; en: PoojaText; ml: PoojaText }> = {
  'ganapathi-homam': {
    published: true,
    en: {
      about: [
        'Ganapathi is worshipped first, before any other deity and before any new work. As Vighneshwara, the lord of obstacles, he clears the way for what we are about to begin.',
        'In this homam he is invoked in the sacred fire and given the offerings he is fond of. In Kerala it is usually done early in the morning, and larger ceremonies often begin with it.',
      ],
      steps: [
        { title: 'Sankalpam', body: 'The priest states the name and birth star of the devotee and the purpose of the homam.' },
        { title: 'Invocation', body: 'The homa kundam is prepared, the fire is lit, and Ganapathi is invoked in it.' },
        { title: 'Offerings', body: 'The ashtadravyam, a mixture of eight items such as coconut, jaggery, beaten rice, malar, banana, sugarcane, sesame and ghee, is offered with his mantras.' },
        { title: 'Prasadam', body: 'After the final offering and aarti, prasadam from the homam is given to the family.' },
      ],
      forWhom: ['Starting a business, job or course of study', 'Moving into a new home', 'Before a wedding or other family function', 'Work that keeps getting delayed or blocked'],
      when: ['Vinayaka Chaturthi', 'The devotee’s birth star day', 'The morning of a new beginning'],
      story: {
        title: 'Around the world in a few steps',
        body: [
          'Shiva and Parvati once offered a divine fruit to whichever son could circle the world first. Murugan set off at once on his peacock.',
          'Ganapathi walked around his parents instead, saying that they were his whole world. The fruit was given to him. The story reminds us that wisdom and devotion can remove an obstacle that speed cannot.',
        ],
      },
    },
    ml: {
      about: [
        'ഏത് ദേവതയെ പൂജിക്കുന്നതിനും ഏത് പുതിയ കാര്യം തുടങ്ങുന്നതിനും മുമ്പ് ആദ്യം ഗണപതിയെ വന്ദിക്കുന്നു. വിഘ്നേശ്വരനായ ഭഗവാൻ നമ്മുടെ മുന്നിലെ തടസ്സങ്ങൾ നീക്കി വഴിയൊരുക്കുന്നു.',
        'ഈ ഹോമത്തിൽ ഗണപതിയെ ഹോമാഗ്നിയിൽ ആവാഹിച്ച് ഇഷ്ടദ്രവ്യങ്ങൾ സമർപ്പിക്കുന്നു. കേരളത്തിൽ സാധാരണയായി അതിരാവിലെയാണ് ഇത് നടത്തുന്നത്. വലിയ ചടങ്ങുകൾ പലപ്പോഴും ഗണപതി ഹോമത്തോടെയാണ് തുടങ്ങുന്നത്.',
      ],
      steps: [
        { title: 'സങ്കല്പം', body: 'ഭക്തന്റെ പേരും ജന്മനക്ഷത്രവും ഹോമത്തിന്റെ ഉദ്ദേശ്യവും പുരോഹിതൻ ചൊല്ലുന്നു.' },
        { title: 'ആവാഹനം', body: 'ഹോമകുണ്ഡം ഒരുക്കി അഗ്നി ജ്വലിപ്പിച്ച് അതിൽ ഗണപതിയെ ആവാഹിക്കുന്നു.' },
        { title: 'ദ്രവ്യസമർപ്പണം', body: 'നാളികേരം, ശർക്കര, അവൽ, മലർ, പഴം, കരിമ്പ്, എള്ള്, നെയ്യ് തുടങ്ങി എട്ട് ദ്രവ്യങ്ങൾ ചേർന്ന അഷ്ടദ്രവ്യം ഗണപതി മന്ത്രങ്ങളോടെ ഹോമിക്കുന്നു.' },
        { title: 'പ്രസാദം', body: 'പൂർണ്ണാഹുതിക്കും ആരതിക്കും ശേഷം ഹോമപ്രസാദം കുടുംബത്തിന് നൽകുന്നു.' },
      ],
      forWhom: ['പുതിയ ബിസിനസ്സോ ജോലിയോ പഠനമോ തുടങ്ങുമ്പോൾ', 'പുതിയ വീട്ടിലേക്ക് താമസം മാറുമ്പോൾ', 'വിവാഹത്തിനോ മറ്റ് കുടുംബ ചടങ്ങുകൾക്കോ മുമ്പ്', 'കാര്യങ്ങൾ തുടർച്ചയായി വൈകുകയോ തടസ്സപ്പെടുകയോ ചെയ്യുമ്പോൾ'],
      when: ['വിനായക ചതുർത്ഥി', 'ഭക്തന്റെ ജന്മനക്ഷത്ര ദിവസം', 'പുതിയ കാര്യം തുടങ്ങുന്ന ദിവസം രാവിലെ'],
      story: {
        title: 'ഏതാനും ചുവടുകളിൽ ലോകം ചുറ്റിയ കഥ',
        body: [
          'ആദ്യം ലോകം ചുറ്റി വരുന്ന മകന് ഒരു ദിവ്യഫലം നൽകാമെന്ന് ഒരിക്കൽ ശിവനും പാർവതിയും പറഞ്ഞു. മുരുകൻ ഉടനെ മയിൽപ്പുറത്ത് യാത്രയായി.',
          'ഗണപതിയാകട്ടെ, മാതാപിതാക്കളാണ് തന്റെ ലോകം എന്ന് പറഞ്ഞ് അവരെ വലംവെച്ചു. ഫലം ഗണപതിക്ക് ലഭിച്ചു. വേഗത്തിന് നീക്കാനാവാത്ത തടസ്സം ബുദ്ധിക്കും ഭക്തിക്കും നീക്കാനാകുമെന്ന് ഈ കഥ ഓർമ്മിപ്പിക്കുന്നു.',
        ],
      },
    },
  },
  'sudarshana-homam': {
    published: true,
    en: {
      about: [
        'Sudarshana is the divine discus of Lord Vishnu. The name means “auspicious to behold”. It stands for the power of Vishnu that protects devotees and destroys what is harmful.',
        'In this homam, Sudarshana is invoked in the fire with his own mantras. Families request it when they feel troubled by fear, ill will or negative influences, and to bring protection to a home.',
      ],
      steps: [
        { title: 'Sankalpam', body: 'The priest states the names and birth stars of the family and the protection they are praying for.' },
        { title: 'Invocation', body: 'The homa kundam is prepared, and Lord Vishnu and Sudarshana are invoked.' },
        { title: 'Offerings', body: 'Ghee, sacred twigs and other offerings are given to the fire while the Sudarshana mantras are chanted.' },
        { title: 'Blessing', body: 'After the final offering and aarti, the family receives prasadam.' },
      ],
      forWhom: ['Fear, bad dreams or unease at home', 'Troubles believed to come from evil eye or ill will', 'Difficulties that keep returning without a clear cause', 'Protection for a home or place of work'],
      when: ['Ekadashi and other days sacred to Vishnu', 'The devotee’s birth star day', 'A day advised after prasnam'],
      story: {
        title: 'The king the discus protected',
        body: [
          'King Ambarisha was a great devotee of Vishnu and kept the Ekadashi fast faithfully. One day the sage Durvasa became angry with him and created a fierce being to destroy him. The king stood still and prayed.',
          'Sudarshana destroyed that being and then pursued the sage across the worlds. Durvasa found safety only when he returned to Ambarisha, and the king himself prayed for him to be spared. The discus protects, and it becomes calm when there is forgiveness.',
        ],
      },
    },
    ml: {
      about: [
        'മഹാവിഷ്ണുവിന്റെ ദിവ്യചക്രമാണ് സുദർശനം. “ശുഭമായ ദർശനം” എന്നാണ് ആ പേരിന്റെ അർത്ഥം. ഭക്തരെ രക്ഷിക്കുകയും ദോഷങ്ങളെ നശിപ്പിക്കുകയും ചെയ്യുന്ന വിഷ്ണുശക്തിയാണത്.',
        'ഈ ഹോമത്തിൽ സുദർശന മന്ത്രങ്ങളോടെ സുദർശനമൂർത്തിയെ അഗ്നിയിൽ ആവാഹിക്കുന്നു. ഭയമോ ശത്രുതയോ ദോഷശക്തികളോ അലട്ടുന്നതായി തോന്നുമ്പോഴും വീടിന്റെ രക്ഷയ്ക്കായും കുടുംബങ്ങൾ ഈ ഹോമം നടത്തുന്നു.',
      ],
      steps: [
        { title: 'സങ്കല്പം', body: 'കുടുംബാംഗങ്ങളുടെ പേരും ജന്മനക്ഷത്രവും അവർ പ്രാർത്ഥിക്കുന്ന കാര്യവും പുരോഹിതൻ ചൊല്ലുന്നു.' },
        { title: 'ആവാഹനം', body: 'ഹോമകുണ്ഡം ഒരുക്കി മഹാവിഷ്ണുവിനെയും സുദർശനമൂർത്തിയെയും ആവാഹിക്കുന്നു.' },
        { title: 'ദ്രവ്യസമർപ്പണം', body: 'സുദർശന മന്ത്രങ്ങൾ ജപിച്ചുകൊണ്ട് നെയ്യും ചമതയും മറ്റ് ദ്രവ്യങ്ങളും അഗ്നിയിൽ സമർപ്പിക്കുന്നു.' },
        { title: 'അനുഗ്രഹം', body: 'പൂർണ്ണാഹുതിക്കും ആരതിക്കും ശേഷം കുടുംബത്തിന് പ്രസാദം നൽകുന്നു.' },
      ],
      forWhom: ['ഭയം, ദുഃസ്വപ്നങ്ങൾ, വീട്ടിലെ അസ്വസ്ഥത', 'ദൃഷ്ടിദോഷമോ ശത്രുദോഷമോ മൂലമെന്ന് കരുതുന്ന പ്രശ്നങ്ങൾ', 'വ്യക്തമായ കാരണമില്ലാതെ ആവർത്തിക്കുന്ന ബുദ്ധിമുട്ടുകൾ', 'വീടിന്റെയോ ജോലിസ്ഥലത്തിന്റെയോ സംരക്ഷണം'],
      when: ['ഏകാദശിയും വിഷ്ണുവിന് പ്രധാനമായ മറ്റ് ദിവസങ്ങളും', 'ഭക്തന്റെ ജന്മനക്ഷത്ര ദിവസം', 'പ്രശ്നം നോക്കി നിർദ്ദേശിക്കുന്ന ദിവസം'],
      story: {
        title: 'സുദർശനചക്രം രക്ഷിച്ച രാജാവ്',
        body: [
          'അംബരീഷ മഹാരാജാവ് ഏകാദശി വ്രതം നിഷ്ഠയോടെ അനുഷ്ഠിച്ചിരുന്ന വലിയ വിഷ്ണുഭക്തനായിരുന്നു. ഒരിക്കൽ ദുർവാസാവ് മഹർഷി കോപിച്ച് രാജാവിനെ നശിപ്പിക്കാൻ ഒരു ഭീകരരൂപത്തെ സൃഷ്ടിച്ചു. രാജാവ് അനങ്ങാതെ നിന്ന് പ്രാർത്ഥിച്ചു.',
          'സുദർശനചക്രം ആ രൂപത്തെ നശിപ്പിച്ചു, പിന്നെ മഹർഷിയെ ലോകങ്ങൾ തോറും പിന്തുടർന്നു. ഒടുവിൽ അംബരീഷന്റെ അടുത്ത് തിരിച്ചെത്തിയപ്പോഴാണ് മഹർഷിക്ക് അഭയം കിട്ടിയത്. അദ്ദേഹത്തെ രക്ഷിക്കാൻ രാജാവുതന്നെ പ്രാർത്ഥിച്ചു. സംരക്ഷിക്കുന്ന ചക്രം ക്ഷമയുള്ളിടത്ത് ശാന്തമാകുന്നു.',
        ],
      },
    },
  },
  'mrityunjaya-homam': {
    published: true,
    en: {
      about: [
        'Mrityunjaya means “the one who conquers death”. It is a name of Lord Shiva, who is worshipped in this form for health, long life and freedom from fear.',
        'The homam is done with the Mrityunjaya mantra from the Rig Veda. It asks Shiva, the three-eyed one, to free us from death as easily as a ripe fruit is released from its stem. It is a prayer that supports the sick and their families, alongside medical treatment and not in place of it.',
      ],
      steps: [
        { title: 'Sankalpam', body: 'The priest states the name and birth star of the person for whom the homam is done.' },
        { title: 'Invocation', body: 'The homa kundam is prepared, and Lord Shiva is invoked as Mrityunjaya.' },
        { title: 'Offerings', body: 'Chittamruthu, banyan buds, sesame, karuka grass, milk, ghee and payasam are offered while the Mrityunjaya mantra is repeated.' },
        { title: 'Prasadam', body: 'After the final offering and aarti, prasadam is given to the person and the family.' },
      ],
      forWhom: ['Long illness or recovery after treatment', 'Fear about health or safety', 'A difficult period shown in the horoscope', 'Prayers for the long life of a family member'],
      when: ['Birthdays and the birth star day', 'The 60th, 70th and 80th birthdays', 'Mondays, Pradosham and Shivaratri'],
      story: {
        title: 'The boy who held on to Shiva',
        body: [
          'Markandeya was born with the blessing of Shiva, but he was destined to live only sixteen years. When that day came, he sat before the Shiva lingam in prayer.',
          'Yama, the god of death, threw his noose, and it fell around both the boy and the lingam he was holding. Shiva appeared, stopped Yama and blessed Markandeya to remain sixteen for ever. This is why Shiva is worshipped as the conqueror of death.',
        ],
      },
    },
    ml: {
      about: [
        '“മൃത്യുവിനെ ജയിച്ചവൻ” എന്നാണ് മൃത്യുഞ്ജയൻ എന്ന പേരിന്റെ അർത്ഥം. ആരോഗ്യത്തിനും ദീർഘായുസ്സിനും ഭയനിവാരണത്തിനുമായി ശിവഭഗവാനെ ഈ ഭാവത്തിൽ ആരാധിക്കുന്നു.',
        'ഋഗ്വേദത്തിലെ മൃത്യുഞ്ജയ മന്ത്രം ജപിച്ചാണ് ഈ ഹോമം നടത്തുന്നത്. പഴുത്ത ഫലം ഞെട്ടിൽ നിന്ന് വേർപെടുന്നതുപോലെ മൃത്യുവിൽ നിന്ന് മോചിപ്പിക്കണമേ എന്ന് മുക്കണ്ണനായ ശിവനോടുള്ള പ്രാർത്ഥനയാണത്. രോഗിക്കും കുടുംബത്തിനും ബലം നൽകുന്ന പ്രാർത്ഥനയാണിത്. ചികിത്സയ്ക്ക് പകരമല്ല, ചികിത്സയോടൊപ്പമാണ് ഇത് നടത്തേണ്ടത്.',
      ],
      steps: [
        { title: 'സങ്കല്പം', body: 'ആർക്കുവേണ്ടിയാണോ ഹോമം നടത്തുന്നത്, ആ വ്യക്തിയുടെ പേരും ജന്മനക്ഷത്രവും പുരോഹിതൻ ചൊല്ലുന്നു.' },
        { title: 'ആവാഹനം', body: 'ഹോമകുണ്ഡം ഒരുക്കി ശിവഭഗവാനെ മൃത്യുഞ്ജയനായി ആവാഹിക്കുന്നു.' },
        { title: 'ദ്രവ്യസമർപ്പണം', body: 'മൃത്യുഞ്ജയ മന്ത്രം ആവർത്തിച്ച് ജപിച്ചുകൊണ്ട് ചിറ്റാമൃത്, പേരാൽമൊട്ട്, എള്ള്, കറുക, പാൽ, നെയ്യ്, പായസം എന്നിവ ഹോമിക്കുന്നു.' },
        { title: 'പ്രസാദം', body: 'പൂർണ്ണാഹുതിക്കും ആരതിക്കും ശേഷം ആ വ്യക്തിക്കും കുടുംബത്തിനും പ്രസാദം നൽകുന്നു.' },
      ],
      forWhom: ['നീണ്ടുനിൽക്കുന്ന രോഗം, ചികിത്സയ്ക്ക് ശേഷമുള്ള വിശ്രമകാലം', 'ആരോഗ്യത്തെയോ സുരക്ഷയെയോ കുറിച്ചുള്ള ഭയം', 'ജാതകത്തിൽ കാണുന്ന പ്രയാസകാലം', 'കുടുംബാംഗത്തിന്റെ ദീർഘായുസ്സിനുള്ള പ്രാർത്ഥന'],
      when: ['പിറന്നാളും ജന്മനക്ഷത്ര ദിവസവും', '60, 70, 80 വയസ്സ് തികയുന്ന പിറന്നാളുകൾ', 'തിങ്കളാഴ്ച, പ്രദോഷം, ശിവരാത്രി'],
      story: {
        title: 'ശിവനെ മുറുകെപ്പിടിച്ച ബാലൻ',
        body: [
          'ശിവന്റെ അനുഗ്രഹത്താൽ ജനിച്ച മാർക്കണ്ഡേയന് പതിനാറ് വയസ്സ് വരെ മാത്രമായിരുന്നു ആയുസ്സ്. ആ ദിവസം വന്നപ്പോൾ ബാലൻ ശിവലിംഗത്തിന് മുന്നിൽ പ്രാർത്ഥനയോടെ ഇരുന്നു.',
          'യമധർമ്മൻ എറിഞ്ഞ കയർ ബാലനെയും അവൻ കെട്ടിപ്പിടിച്ചിരുന്ന ശിവലിംഗത്തെയും ഒരുമിച്ച് ചുറ്റി. ശിവൻ പ്രത്യക്ഷനായി യമനെ തടഞ്ഞു, എന്നും പതിനാറ് വയസ്സായിരിക്കാൻ മാർക്കണ്ഡേയനെ അനുഗ്രഹിച്ചു. അതുകൊണ്ടാണ് ശിവനെ മൃത്യുഞ്ജയനായി ആരാധിക്കുന്നത്.',
        ],
      },
    },
  },
};

// Master list of pooja materials, taken from the printed list of Pulikkal
// Shankarodath Kovilakam (150 printed items + 1 handwritten). The `id` is the serial
// number on that printed sheet — keep it stable, pooja lists refer to it. 152–158 are the
// flowers and garlands usually written on the back of the sheet.
//
// This file is the starting point. Edits made in /admin/materials are stored in the
// `pooja_materials` table and laid over it (see src/lib/materials.ts).

export type CategoryId =
  | 'powders' | 'fragrance' | 'liquids' | 'grains' | 'sweets' | 'fruits'
  | 'leaves' | 'samidha' | 'vessels' | 'cloth' | 'idols';

export interface Category { id: CategoryId; en: string; ml: string; shopEn: string; shopMl: string }

export const CATEGORIES: Category[] = [
  { id: 'powders',   en: 'Kalam Colours & Sacred Powders', ml: 'കളപ്പൊടികളും പൂജാപ്പൊടികളും', shopEn: 'Pooja store', shopMl: 'പൂജാ സ്റ്റോർ' },
  { id: 'fragrance', en: 'Fragrance, Incense & Lamp',      ml: 'സുഗന്ധദ്രവ്യങ്ങൾ, ധൂപം, ദീപം',  shopEn: 'Pooja store', shopMl: 'പൂജാ സ്റ്റോർ' },
  { id: 'liquids',   en: 'Oils, Dairy & Liquids',          ml: 'എണ്ണ, പാൽ, ദ്രവ്യങ്ങൾ',          shopEn: 'Grocery / dairy', shopMl: 'പലചരക്ക് / പാൽക്കട' },
  { id: 'grains',    en: 'Grains, Pulses & Seeds',         ml: 'ധാന്യങ്ങളും പയറുകളും',          shopEn: 'Grocery', shopMl: 'പലചരക്ക് കട' },
  { id: 'sweets',    en: 'Sweeteners & Spices',            ml: 'മധുരവും സുഗന്ധവ്യഞ്ജനങ്ങളും',   shopEn: 'Grocery', shopMl: 'പലചരക്ക് കട' },
  { id: 'fruits',    en: 'Fruits, Coconut & Betel',        ml: 'പഴങ്ങൾ, നാളികേരം, വെറ്റില',     shopEn: 'Fruit & vegetable shop', shopMl: 'പഴം–പച്ചക്കറി കട' },
  { id: 'leaves',    en: 'Flowers, Leaves & Grasses',      ml: 'പൂക്കൾ, ഇലകൾ, പുല്ലുകൾ',        shopEn: 'Flower shop / gather locally', shopMl: 'പൂക്കട / നാട്ടിൽ നിന്ന്' },
  { id: 'samidha',   en: 'Samidha & Fire Materials',       ml: 'ചമതയും ഹോമദ്രവ്യങ്ങളും',        shopEn: 'Pooja store / gather locally', shopMl: 'പൂജാ സ്റ്റോർ / നാട്ടിൽ നിന്ന്' },
  { id: 'vessels',   en: 'Vessels, Lamps & Tools',         ml: 'പാത്രങ്ങൾ, വിളക്ക്, ഉപകരണങ്ങൾ', shopEn: 'Vessel shop / from home', shopMl: 'പാത്രക്കട / വീട്ടിൽ നിന്ന്' },
  { id: 'cloth',     en: 'Cloth & Thread',                 ml: 'വസ്ത്രങ്ങളും നൂലും',              shopEn: 'Textile shop', shopMl: 'തുണിക്കട' },
  { id: 'idols',     en: 'Idols, Metals & Sacred Objects', ml: 'പ്രതിമകളും ലോഹരൂപങ്ങളും',       shopEn: 'Jeweller / metal shop', shopMl: 'സ്വർണ്ണ–വെള്ളി / ലോഹക്കട' },
];

export const UNITS = ['g', 'kg', 'ml', 'l', 'nos', 'packet', 'box', 'bundle', 'handful', 'hand', 'pan', 'metre', 'mulam', 'set'] as const;
export type Unit = (typeof UNITS)[number];
export const UNIT_EN: Record<Unit, string> = {
  g: 'g', kg: 'kg', ml: 'ml', l: 'litre', nos: 'nos', packet: 'packet', box: 'box', bundle: 'bundle',
  handful: 'handful', hand: 'hand (of bananas)', pan: 'pan', metre: 'metre', mulam: 'mulam', set: 'set',
};
export const UNIT_ML: Record<Unit, string> = {
  g: 'ഗ്രാം', kg: 'കിലോ', ml: 'മി.ലി.', l: 'ലിറ്റർ', nos: 'എണ്ണം', packet: 'പാക്കറ്റ്', box: 'ബോക്സ്', bundle: 'കെട്ട്',
  handful: 'പിടി', hand: 'ചീർപ്പ്', pan: 'ചട്ടി', metre: 'മീറ്റർ', mulam: 'മുഴം', set: 'സെറ്റ്',
};

/** How quantities behave once several homams are combined (used by the later combo step). */
export type CombineRule = 'add' | 'share' | 'person';

export interface Material {
  id: number;
  category: CategoryId;
  unit: Unit;
  combine: CombineRule;
  en: string;
  /** Malayalam name spelt in English letters, for searching. */
  tl: string;
  ml: string;
  /** Buying tip: how to recognise it, or what not to confuse it with. */
  tipEn?: string;
  tipMl?: string;
  /** Name or reading still to be confirmed by the Kovilakam. Shown only in admin. */
  check?: string;
}

type Row = [number, CategoryId, Unit, CombineRule, string, string, string, string?, string?, string?];

const ROWS: Row[] = [
  [1, 'powders', 'g', 'add', 'Turmeric powder', 'manjal podi', 'മഞ്ഞൾപൊടി', 'Buy pure turmeric, without salt or other spices mixed in.', 'ഉപ്പോ മറ്റു മസാലയോ ചേരാത്ത ശുദ്ധമായ മഞ്ഞൾപ്പൊടി വാങ്ങുക.'],
  [2, 'powders', 'kg', 'add', 'Rice powder', 'ari podi', 'അരിപൊടി', 'Soak the rice, dry it, then grind it slightly coarse.', 'നനച്ച് ഉണക്കി തരിയായി പൊടിച്ചത്.'],
  [3, 'powders', 'g', 'add', 'Black powder (kalam colour)', 'kari podi', 'കരിപൊടി', 'For drawing the kalam. Not for eating.', 'കളം വരയ്ക്കാനുള്ളത്. ഭക്ഷ്യയോഗ്യമല്ല.'],
  [4, 'powders', 'g', 'add', 'Green powder (kalam colour)', 'pacha podi', 'പച്ചപൊടി', 'For drawing the kalam. Not for eating.', 'കളം വരയ്ക്കാനുള്ളത്. ഭക്ഷ്യയോഗ്യമല്ല.'],
  [5, 'grains', 'kg', 'add', 'Paddy (rice with husk)', 'nellu', 'നെല്ല്', 'Whole grain with the husk on, not rice.', 'ഉമി കളയാത്ത നെല്ല്; അരിയല്ല.'],
  [6, 'grains', 'kg', 'add', 'Unakkalari (raw red-streaked rice)', 'unangalari unakkalari', 'ഉണങ്ങലരി', 'Raw sun-dried rice, not parboiled. Parboiled rice is item 100.', 'പുഴുങ്ങാത്ത, ഉണക്കിയ അരി. പുഴുങ്ങലരി (100) വേറെയാണ്.'],
  [7, 'leaves', 'bundle', 'add', 'Darbha grass', 'darbha pullu', 'ദർഭപുല്ല്', 'Long, dry, sharp-edged grass. Kusha (70) and karuka (98) are listed separately.', 'നീളമുള്ള, മൂർച്ചയുള്ള പുല്ല്. കുശയും (70) കറുകയും (98) വേറെയാണ്.'],
  [8, 'powders', 'g', 'add', 'Sandalwood powder', 'chandana podi', 'ചന്ദനപൊടി'],
  [9, 'powders', 'g', 'add', 'Bhasmam (sacred ash)', 'bhasmam', 'ഭസ്മം'],
  [10, 'powders', 'g', 'add', 'Kumkum', 'kumkumam', 'കുങ്കുമം', 'Red kumkum powder. Saffron (82) is a different item.', 'ചുവന്ന കുങ്കുമപ്പൊടി. കുങ്കുമപ്പൂവ് (82) വേറെയാണ്.'],
  [11, 'fragrance', 'packet', 'add', 'Cotton wicks', 'thiri nool', 'തിരിനൂൽ', 'Wick thread for oil lamps.', 'വിളക്കുതിരിക്കുള്ള നൂൽ.'],
  [12, 'fragrance', 'packet', 'add', 'Incense sticks (agarbatti)', 'chandana thiri', 'ചന്ദനത്തിരി'],
  [13, 'fragrance', 'g', 'add', 'Camphor', 'karpooram', 'കർപ്പൂരം', 'Camphor for burning. Edible camphor (77) is a different item.', 'കത്തിക്കാനുള്ളത്. പച്ചകർപ്പൂരം (77) വേറെയാണ്.'],
  [14, 'liquids', 'l', 'add', 'Sesame (gingelly) oil', 'nallenna', 'നല്ലെണ്ണ', 'Pure sesame oil, not blended "lamp oil".', 'ശുദ്ധമായ എള്ളെണ്ണ; കലർപ്പുള്ള വിളക്കെണ്ണയല്ല.'],
  [15, 'liquids', 'kg', 'add', 'Ghee', 'neyyu', 'നെയ്യ്', 'Pure cow ghee.', 'ശുദ്ധമായ പശുവിൻ നെയ്യ്.'],
  [16, 'liquids', 'g', 'add', 'Honey', 'then', 'തേൻ'],
  [17, 'liquids', 'l', 'add', "Cow's milk", 'pashuvin paal', 'പശുവിൻപാൽ', 'Fresh; buy on the day.', 'പുതിയത്; അന്നേ ദിവസം വാങ്ങുക.'],
  [18, 'liquids', 'nos', 'add', 'Tender coconut', 'ilaneer', 'ഇളനീർ', 'Green tender coconut, uncut.', 'മുറിക്കാത്ത ഇളനീർ.'],
  [19, 'grains', 'kg', 'add', 'Malar (popped paddy), matta', 'malar', 'മലർ (മട്ട)', 'Popped from paddy. Not puffed rice (pori).', 'നെല്ല് വറുത്ത മലർ; പൊരിയല്ല.'],
  [20, 'grains', 'kg', 'add', 'Beaten rice (aval), matta', 'avil aval', 'അവിൽ (മട്ട)', 'The red or brown variety.', 'ചുവന്ന മട്ട അവിൽ.'],
  [21, 'sweets', 'kg', 'add', 'Kavadi jaggery', 'kavadi sharkkara', 'കാവടി ശർക്കര', undefined, undefined, 'Confirm the exact type of jaggery'],
  [22, 'sweets', 'g', 'add', 'Rock sugar (kalkandam)', 'kalkandam', 'കൽക്കണ്ടം'],
  [23, 'sweets', 'g', 'add', 'Raisins', 'munthiri', 'മുന്തിരി', 'Dried raisins.', 'ഉണക്കമുന്തിരി.', 'Confirm: dried raisins or fresh grapes'],
  [24, 'sweets', 'kg', 'add', 'Jaggery', 'sharkkara vellam', 'ശർക്കര (വെല്ലം)'],
  [25, 'sweets', 'kg', 'add', 'Sugar', 'panchasara', 'പഞ്ചസാര'],
  [26, 'sweets', 'g', 'add', 'Cardamom', 'elakka', 'ഏലയ്ക്ക'],
  [27, 'fragrance', 'ml', 'add', 'Rose water', 'panineer', 'പനിനീര്'],
  [28, 'cloth', 'nos', 'add', 'Ball of cotton thread', 'unda nool', 'ഉണ്ടനൂൽ', 'White cotton thread, wound in a ball.', 'ഉണ്ടയായി ചുറ്റിയ വെള്ള പരുത്തിനൂൽ.'],
  [29, 'fragrance', 'g', 'add', 'Sambrani (benzoin)', 'sambrani', 'സാമ്പ്രാണി'],
  [30, 'fragrance', 'g', 'add', 'Dashangam (ten-herb incense)', 'dashangam', 'ദശാംഗം', 'Incense powder made of ten ingredients.', 'പത്തു ദ്രവ്യങ്ങൾ ചേർന്ന ധൂപപ്പൊടി.'],
  [31, 'powders', 'g', 'add', 'Ashtagandham (eight fragrances)', 'ashtagandham', 'അഷ്ടഗന്ധം'],
  [32, 'fruits', 'nos', 'add', 'Betel leaves', 'vettila', 'വെറ്റില', 'Fresh and untorn, with tips intact.', 'കീറാത്ത, തുമ്പുള്ള പുതിയ വെറ്റില.'],
  [33, 'fruits', 'nos', 'add', 'Areca nut', 'adakka', 'അടയ്ക്ക'],
  [34, 'fruits', 'g', 'add', 'Slaked lime (chunnambu)', 'chunnambu', 'ചുണ്ണാമ്പ്', 'The white lime paste used with betel. Not the citrus fruit.', 'വെറ്റിലയ്ക്കൊപ്പമുള്ള ചുണ്ണാമ്പ്.'],
  [35, 'leaves', 'nos', 'add', 'Banana leaf with tip', 'thooshanila nakkila', 'തൂശനില (നാക്കില)', 'The end piece of the leaf, with its pointed tip.', 'തുമ്പോടുകൂടിയ വാഴയില.'],
  [36, 'fruits', 'nos', 'add', 'Coconut', 'nalikeram thenga', 'നാളികേരം'],
  [37, 'fruits', 'nos', 'add', 'Small bananas', 'cheru pazham', 'ചെറുപഴം'],
  [38, 'fruits', 'nos', 'add', 'Nendran banana', 'nenthra pazham', 'നേന്ത്രപഴം', 'The large Kerala banana.', 'വലിയ ഏത്തപ്പഴം.'],
  [39, 'fruits', 'nos', 'add', 'Kadali banana', 'kadali pazham', 'കദളിപഴം', 'A particular small variety used for offerings; ask for "kadali" by name.', 'നിവേദ്യത്തിനുള്ള പ്രത്യേക ഇനം; "കദളി" എന്നു തന്നെ ചോദിക്കുക.'],
  [40, 'fruits', 'nos', 'add', 'Sugarcane', 'karimbu', 'കരിമ്പ്'],
  [41, 'fruits', 'nos', 'add', 'Citron (Ganapathi narangai)', 'ganapathi naranga', 'ഗണപതിനാരങ്ങ', 'A large, thick-skinned citrus fruit. Not an ordinary lemon (104).', 'വലിയ, കട്ടിത്തൊലിയുള്ള നാരങ്ങ. സാധാരണ ചെറുനാരങ്ങയല്ല (104).'],
  [42, 'fruits', 'nos', 'add', 'Dry coconut (copra)', 'kotta thenga kopra', 'കൊട്ടതേങ്ങ (കൊപ്ര)'],
  [43, 'leaves', 'kg', 'add', 'Cleaned flowers', 'vrithiyakkiya pushpam', 'വൃത്തിയാക്കിയ പുഷ്പം', 'Loose flowers, cleaned; buy fresh on the day.', 'വൃത്തിയാക്കിയ പൂക്കൾ; അന്നേ ദിവസം വാങ്ങുക.'],
  [44, 'leaves', 'nos', 'add', 'Flower garland (varyar mala)', 'poomala varyarmala', 'പൂമാല (വാര്യർമാല)'],
  [45, 'samidha', 'nos', 'add', 'Red sandalwood stick', 'raktha chandana mutti', 'രക്തചന്ദന മുട്ടി', 'Red-coloured wood. The pale sandalwood stick is item 46.', 'ചുവന്ന നിറമുള്ള തടി. ചന്ദനമുട്ടി (46) വേറെയാണ്.'],
  [46, 'samidha', 'nos', 'add', 'Sandalwood stick', 'chandana mutti', 'ചന്ദനമുട്ടി'],
  [47, 'vessels', 'nos', 'share', 'Areca-sheath hand fan', 'veeshupala', 'വീശുപാള', 'Used to fan the homam fire.', 'ഹോമാഗ്നി വീശാൻ.'],
  [48, 'samidha', 'kg', 'add', 'Jackfruit firewood', 'plavinte viraku', 'പ്ലാവിന്റെ വിറക്', 'Dry, split jackfruit wood.', 'ഉണങ്ങിയ, കീറിയ പ്ലാവിൻ വിറക്.'],
  [49, 'samidha', 'kg', 'add', 'Coconut husk / fibre', 'chakiri', 'ചകിരി'],
  [50, 'samidha', 'nos', 'add', 'Coconut shell', 'chiratta', 'ചിരട്ട'],
  [51, 'grains', 'g', 'add', 'Sesame seeds', 'ellu', 'എള്ള്', undefined, undefined, 'Confirm: black sesame?'],
  [52, 'grains', 'g', 'add', 'Mustard seeds', 'kaduku', 'കടുക്', 'Ordinary dark mustard. White mustard is item 54.', 'സാധാരണ കടുക്. വെള്ളകടുക് (54) വേറെയാണ്.'],
  [53, 'grains', 'g', 'add', 'Black pepper', 'kurumulaku', 'കുരുമുളക്'],
  [54, 'grains', 'g', 'add', 'White mustard seeds', 'vella kaduku', 'വെള്ളകടുക്', 'Pale yellow seeds, not the dark kind.', 'ഇളം മഞ്ഞനിറമുള്ളത്.'],
  [55, 'fragrance', 'g', 'add', 'Sandalwood shavings', 'chandana cheth', 'ചന്ദനചെത്ത്'],
  [56, 'leaves', 'bundle', 'add', 'Vetiver roots', 'ramacham', 'രാമച്ചം', 'Dried, fragrant brown roots.', 'ഉണങ്ങിയ, സുഗന്ധമുള്ള വേര്.'],
  [57, 'leaves', 'nos', 'add', 'Karuka tied as pavithram', 'pavithram kettiya karuka', 'പവിത്രം കെട്ടിയ കറുക', 'Karuka grass tied into ritual rings.', 'പവിത്രമായി കെട്ടിയ കറുകപ്പുല്ല്.'],
  [58, 'leaves', 'nos', 'add', 'Chittamruthu / giloy (fresh)', 'chittamruthu', 'ചിറ്റാമൃത് (പച്ച)', 'Fresh green stem, not the dried or powdered form.', 'പച്ചയായ വള്ളി; ഉണക്കിയതോ പൊടിയോ അല്ല.'],
  [59, 'leaves', 'nos', 'add', 'Banyan buds (fresh)', 'peral mottu', 'പേരാൽ മൊട്ട് (പച്ച)', 'Fresh pointed leaf buds of the banyan tree.', 'പേരാലിന്റെ പച്ച മൊട്ട്.'],
  [60, 'samidha', 'nos', 'add', 'Vahni / shami twigs', 'vahni vanni', 'വഹ്നി'],
  [61, 'samidha', 'nos', 'add', 'Kadaladi (prickly chaff flower)', 'kadaladi', 'കടലാടി'],
  [62, 'samidha', 'nos', 'add', 'Erukku (crown flower) twigs', 'erukku', 'എരുക്ക്', 'The milky sap irritates skin and eyes; handle with care.', 'ഇതിന്റെ കറ കണ്ണിലും തൊലിയിലും ആകാതെ സൂക്ഷിക്കുക.'],
  [63, 'samidha', 'nos', 'add', 'Plash / palasha twigs (chenchamatha)', 'plash chenchamatha palash', 'പ്ലാശ് (ചെൻചമത)'],
  [64, 'samidha', 'nos', 'add', 'Athi (cluster fig) twigs', 'athi', 'അത്തി'],
  [65, 'samidha', 'nos', 'add', 'Arayal (peepal) twigs', 'arayal', 'അരയാൽ'],
  [66, 'samidha', 'nos', 'add', 'Bilva (koovalam) twigs', 'koovala chamatha', 'കൂവള ചമത'],
  [67, 'samidha', 'nos', 'add', 'Nelli (gooseberry) twigs', 'nelli', 'നെല്ലി', undefined, undefined, 'Confirm: twigs, fruit or leaves'],
  [68, 'samidha', 'nos', 'add', 'Ithi (Ficus) twigs', 'ithi', 'ഇത്തി', 'One of the four nalpamara trees.', 'നാൽപാമരങ്ങളിൽ ഒന്ന്.'],
  [69, 'samidha', 'bundle', 'add', 'Nalpamara twigs (four fig trees)', 'nalpamara chamatha', 'നാൽപാമര ചമത', 'Twigs of athi, ithi, arayal and peral.', 'അത്തി, ഇത്തി, അരയാൽ, പേരാൽ എന്നിവയുടെ ചമത.'],
  [70, 'leaves', 'bundle', 'add', 'Kusha grass', 'kusha pullu', 'കുശപുല്ല്', 'Listed separately from darbha (7); ask for it by name.', 'ദർഭയിൽ (7) നിന്ന് വേറെയായി ചോദിച്ചു വാങ്ങുക.'],
  [71, 'leaves', 'nos', 'add', 'Mukkutti plant', 'mukkutti', 'മുക്കുറ്റി', 'Small plant with yellow flowers and a ring of leaves.', 'മഞ്ഞപ്പൂവുള്ള ചെറിയ ചെടി.'],
  [72, 'samidha', 'nos', 'add', 'Kumizh (Gmelina) twigs', 'kumizh chamatha', 'കുമിഴ് ചമത'],
  [73, 'powders', 'g', 'add', 'Nalpamara powder', 'nalpamara podi', 'നാൽപാമര പൊടി', 'Bark powder of the four fig trees.', 'നാൽപാമരത്തൊലിയുടെ പൊടി.'],
  [74, 'powders', 'g', 'add', 'Vaka powder', 'vaka podi', 'വാകപൊടി', 'Used for bathing the deity.', 'വിഗ്രഹം അഭിഷേകത്തിന് ഉപയോഗിക്കുന്നത്.'],
  [75, 'leaves', 'nos', 'add', 'Incha (natural bark scrubber)', 'eencha incha', 'ഈഞ്ച', 'Fibrous bark, used with vaka powder.', 'വാകപ്പൊടിയോടൊപ്പം ഉപയോഗിക്കുന്ന നാരുള്ള തൊലി.', 'Confirm reading: ഇഞ്ച (bark scrubber)'],
  [76, 'grains', 'set', 'add', 'Navadhanyam (nine grains)', 'navadhanyam', 'നവധാന്യം', 'Sold as a ready packet of nine grains.', 'ഒൻപതു ധാന്യങ്ങളുടെ പാക്കറ്റ്.'],
  [77, 'fragrance', 'g', 'add', 'Edible camphor', 'pacha karpooram', 'പച്ചകർപ്പൂരം', 'Never use burning camphor (13) in its place.', 'കത്തിക്കുന്ന കർപ്പൂരം (13) പകരം ഉപയോഗിക്കരുത്.'],
  [78, 'fragrance', 'g', 'add', 'Ashtabandham (idol-fixing paste)', 'ashtabandham', 'അഷ്ടബന്ധം', 'A resin paste that fixes the idol to its base.', 'വിഗ്രഹം പീഠത്തിൽ ഉറപ്പിക്കുന്ന കൂട്ട്.'],
  [79, 'cloth', 'nos', 'add', 'Darbha rope', 'darbha kayar', 'ദർഭകയർ', 'Rope twisted from darbha grass.', 'ദർഭപ്പുല്ല് പിരിച്ച കയർ.'],
  [80, 'sweets', 'g', 'add', 'Cloves', 'grampoo', 'ഗ്രാമ്പൂ'],
  [81, 'fruits', 'nos', 'add', 'Chundanga (for punyaham)', 'punyaha chundanga', 'പുണ്യാഹ ചുണ്ടങ്ങ', 'Small wild berry of the brinjal family.', 'ചെറിയ ചുണ്ടങ്ങ.', 'Confirm the variety used for punyaham'],
  [82, 'fragrance', 'g', 'add', 'Saffron', 'kumkuma poovu', 'കുങ്കുമ പൂവ്', 'Thin red strands, sold by the gram. Not kumkum powder (10).', 'ചുവന്ന നാരുകൾ. കുങ്കുമപ്പൊടിയല്ല (10).'],
  [83, 'samidha', 'nos', 'add', 'Dried cow-dung cakes', 'varatti', 'വരട്ടി'],
  [84, 'liquids', 'l', 'add', 'Cow urine and cow dung', 'gomuthram chanakam', 'ഗോമൂത്രം, ചാണകം', 'Two items; collect them fresh in separate containers.', 'രണ്ടും വെവ്വേറെ പാത്രങ്ങളിൽ പുതിയതായി എടുക്കുക.'],
  [85, 'liquids', 'l', 'add', 'Curd', 'thairu', 'തൈര്'],
  [86, 'sweets', 'g', 'add', 'Bhoora sugar (fine unrefined sugar)', 'bhoori panchasara', 'ഭൂരിപഞ്ചസാര', undefined, undefined, 'Confirm the English name'],
  [87, 'fragrance', 'set', 'add', 'Aragaja, javvadu and punugu', 'aragajam javvad punuk', 'അരഗജം, ജവ്വാദ്, പുനുക്', 'Three separate fragrances.', 'മൂന്നു വ്യത്യസ്ത സുഗന്ധദ്രവ്യങ്ങൾ.'],
  [88, 'leaves', 'nos', 'add', 'Areca flower spray', 'kavungin pookkula', 'കവുങ്ങിൻ പൂക്കുല', 'From the areca palm. The coconut flower spray is item 89.', 'കവുങ്ങിന്റേത്. തെങ്ങിൻപൂക്കുല (89) വേറെയാണ്.'],
  [89, 'leaves', 'nos', 'add', 'Coconut flower spray', 'thengin pookkula', 'തെങ്ങിൻപൂക്കുല', 'From the coconut palm. The areca flower spray is item 88.', 'തെങ്ങിന്റേത്. കവുങ്ങിൻപൂക്കുല (88) വേറെയാണ്.'],
  [90, 'leaves', 'set', 'share', 'Plantain stems and tender coconut fronds', 'vazha kuruthola', 'വാഴ, കുരുത്തോല', 'Two items, for decorating the pooja space.', 'അലങ്കാരത്തിനുള്ള രണ്ടിനങ്ങൾ.'],
  [91, 'fragrance', 'g', 'add', 'Kunkilyam and frankincense', 'kunkilyam kunthirikkam', 'കുങ്കില്യം, കുന്തിരിക്കം', 'Two different resins.', 'രണ്ടു വ്യത്യസ്ത കറകൾ.'],
  [92, 'leaves', 'bundle', 'add', 'Bunch of banyan / peepal leaves', 'aalila koth', 'ആലിലകൊത്ത്', undefined, undefined, 'Confirm: peepal or banyan'],
  [93, 'leaves', 'bundle', 'add', 'Bunch of mango leaves', 'mavila koth', 'മാവില കൊത്ത്'],
  [94, 'leaves', 'nos', 'add', 'Jackfruit leaves', 'plavila', 'പ്ലാവില'],
  [95, 'vessels', 'nos', 'share', 'Mat', 'paya', 'പായ', 'Woven grass or leaf mat, not plastic.', 'പുല്ലുപായ അല്ലെങ്കിൽ തഴപ്പായ; പ്ലാസ്റ്റിക് അല്ല.'],
  [96, 'vessels', 'nos', 'share', 'Bricks (red)', 'ishtika chenkallu', 'ഇഷ്ടിക (ചെങ്കല്ല്)', 'For building the homakundam.', 'ഹോമകുണ്ഡം ഒരുക്കാൻ.'],
  [97, 'vessels', 'kg', 'share', 'Sand', 'manal', 'മണൽ', 'Clean, sieved sand.', 'അരിച്ച വൃത്തിയുള്ള മണൽ.'],
  [98, 'leaves', 'bundle', 'add', 'Karuka grass (durva)', 'karuka pullu', 'കറുകപുല്ല്', 'Short, soft green grass; buy fresh. Not darbha (7).', 'ചെറിയ, മൃദുവായ പച്ചപ്പുല്ല്. ദർഭയല്ല (7).'],
  [99, 'vessels', 'nos', 'share', 'Bamboo poles (green)', 'mulakkol', 'മുളക്കോൽ (പച്ച)'],
  [100, 'grains', 'kg', 'add', 'Parboiled rice', 'puzhungalari', 'പുഴുങ്ങലരി'],
  [101, 'grains', 'kg', 'add', 'White raw rice', 'vella pachari', 'വെള്ളപച്ചരി', 'Raw, not parboiled.', 'പുഴുങ്ങാത്ത വെള്ള അരി.'],
  [102, 'vessels', 'set', 'share', 'Idangazhi and nazhi (measures)', 'idangazhi nazhi', 'ഇടങ്ങഴി, നാഴി', 'Traditional Kerala measuring vessels.', 'അളവുപാത്രങ്ങൾ.'],
  [103, 'sweets', 'g', 'add', 'Dry ginger', 'chukku', 'ചുക്ക്'],
  [104, 'fruits', 'nos', 'add', 'Lemon', 'naranga', 'നാരങ്ങ', 'Ordinary small lemon. Citron is item 41.', 'സാധാരണ ചെറുനാരങ്ങ. ഗണപതിനാരങ്ങ (41) വേറെയാണ്.'],
  [105, 'sweets', 'g', 'add', 'Karippetti (palm jaggery blocks)', 'karippetti', 'കരിപ്പെട്ടി', 'Dark palm jaggery. Palm sugar (112) is listed separately.', 'കറുത്ത കരിപ്പെട്ടി. പനം ശർക്കര (112) വേറെയാണ്.'],
  [106, 'vessels', 'nos', 'share', 'Winnowing tray', 'muram', 'മുറം'],
  [107, 'vessels', 'set', 'share', 'Billhook, knife and matchbox', 'koduval kathi theeppetti', 'കൊടുവാൾ, കത്തി, തീപ്പെട്ടി'],
  [108, 'vessels', 'set', 'share', 'Plates, ladle, small pot and stacking vessels', 'thalangal karandi cheriya kudam adukku pathram', 'താലങ്ങൾ, കരണ്ടി, ചെറിയ കുടം, അടുക്ക് പാത്രം'],
  [109, 'vessels', 'set', 'share', 'Uruli (for cooking nivedyam) and spatula', 'uruli chattukam', 'ഉരുളി (നിവേദ്യം ഉണ്ടാക്കാൻ), ചട്ടുകം', 'Keep it only for nivedyam.', 'നിവേദ്യത്തിനു മാത്രം ഉപയോഗിക്കുക.'],
  [110, 'vessels', 'nos', 'share', 'Stove / cooking arrangement', 'aduppu soukaryam', 'അടുപ്പ് സൗകര്യം'],
  [111, 'vessels', 'nos', 'add', 'Areca-leaf cups (donna)', 'kavungin donna', 'കവുങ്ങിൻ ദൊണ്ണ'],
  [112, 'sweets', 'g', 'add', 'Palm jaggery', 'panam sharkkara', 'പനം ശർക്കര'],
  [113, 'vessels', 'nos', 'share', 'Nilavilakku (standing oil lamp)', 'nilavilakku', 'നിലവിളക്ക്'],
  [114, 'idols', 'nos', 'add', 'Gold serpent', 'swarna sarppam', 'സ്വർണ്ണ സർപ്പം', 'Ask the priest for the weight before ordering.', 'തൂക്കം പൂജാരിയോട് ചോദിച്ച ശേഷം വാങ്ങുക.'],
  [115, 'idols', 'nos', 'add', 'Silver egg', 'velli mutta', 'വെള്ളി മുട്ട'],
  [116, 'idols', 'nos', 'add', 'Copper anthill form', 'chembin puttu roopam', 'ചെമ്പിൻ പുറ്റു രൂപം', 'A small copper figure of a serpent anthill.', 'നാഗപ്പുറ്റിന്റെ ചെമ്പുരൂപം.'],
  [117, 'idols', 'nos', 'share', 'Brass oil uruli', 'pichala enna uruli', 'പിച്ചള എണ്ണ ഉരുളി'],
  [118, 'idols', 'nos', 'add', 'Ashesha prathima (copper)', 'ashesha prathima', 'അശേഷ പ്രതിമ (ചെമ്പ്)', undefined, undefined, 'Confirm the English description'],
  [119, 'idols', 'nos', 'add', 'Four-armed figure (silver, 12½ panathookkam)', 'chathur bahu roopam', 'ചതുർ ബാഹുരൂപം (വെള്ളി 12 1/2 പണതൂക്കം)'],
  [120, 'idols', 'nos', 'add', 'Female figure (silver, 6¼ panathookkam)', 'sthree prathima', 'സ്ത്രീ പ്രതിമ (വെള്ളി 6 1/4 പണതൂക്കം)'],
  [121, 'idols', 'nos', 'add', 'Male figure (silver, 6¼ panathookkam)', 'purusha prathima', 'പുരുഷ പ്രതിമ (വെള്ളി 6 1/4 പണതൂക്കം)'],
  [122, 'idols', 'nos', 'add', 'Chandrakala (crescent moon)', 'chandrakkala', 'ചന്ദ്രക്കല', undefined, undefined, 'Confirm the metal'],
  [123, 'idols', 'nos', 'add', 'Gopikuri (tilak ornament)', 'gopikuri', 'ഗോപികുറി', undefined, undefined, 'Confirm the metal'],
  [124, 'idols', 'nos', 'add', 'Thali', 'thali', 'താലി'],
  [125, 'fragrance', 'nos', 'add', 'Anjana stone', 'anjana kallu', 'അഞ്ജനകല്ല്'],
  [126, 'vessels', 'nos', 'share', 'Kindi (spouted water vessel)', 'kindi', 'കിണ്ടി'],
  [127, 'cloth', 'nos', 'person', 'Pair of thorthu (large)', 'ina thorthu', 'ഇണതോർത്ത് (വലുത്)', 'Two joined Kerala towels, large size.', 'വലിയ ഇണത്തോർത്ത്.'],
  [128, 'cloth', 'nos', 'person', 'Double mundu', 'double mundu', 'ഡബിൾമുണ്ട്'],
  [129, 'cloth', 'nos', 'person', 'Uthareeyam (upper cloth)', 'uthareeyam melmundu', 'ഉത്തരീയം (മേൽമുണ്ട്)'],
  [130, 'cloth', 'nos', 'add', 'Yellow silk', 'manja pattu', 'മഞ്ഞപട്ട്'],
  [131, 'cloth', 'nos', 'add', 'Red silk', 'chuvanna pattu', 'ചുവന്നപട്ട്'],
  [132, 'cloth', 'nos', 'person', 'Eerezha thorthu (double-thread towel), washed', 'eerezha thorthu', 'ഈരെഴ തോർത്ത് അലക്കിയത്', 'Wash it before the pooja.', 'പൂജയ്ക്കു മുൻപ് അലക്കിയെടുക്കുക.'],
  [133, 'cloth', 'nos', 'add', 'Black silk', 'karuppu pattu', 'കറുപ്പ് പട്ട്'],
  [134, 'cloth', 'nos', 'add', 'Blue silk', 'neela pattu', 'നീലപട്ട്'],
  [135, 'cloth', 'nos', 'add', 'Mull mundu and coarse (gada) mundu', 'mallu mundu gada mundu', 'മല്ല് മുണ്ട്, ഗാഡമുണ്ട്'],
  [136, 'cloth', 'nos', 'add', 'Rose silk and saffron silk', 'rose pattu kavi pattu', 'റോസ് പട്ട്, കാവിപട്ട്'],
  [137, 'cloth', 'set', 'add', 'Navagraha silks (set of 9)', 'navagraha pattu', 'നവഗ്രഹപട്ട് (9 എണ്ണം)', 'Nine cloths, one colour for each graha.', 'ഓരോ ഗ്രഹത്തിനും ഓരോ നിറം; ആകെ ഒൻപത്.'],
  [138, 'vessels', 'nos', 'add', 'Clay kalasham pots', 'man kalasha kudam', 'മൺകലശ കുടം', 'Check for cracks and leaks.', 'വിള്ളലും ചോർച്ചയും ഇല്ലെന്ന് ഉറപ്പാക്കുക.'],
  [139, 'vessels', 'nos', 'share', 'Brass or copper pot (kudam)', 'pichala chembu kudam', 'പിച്ചള അഥവാ ചെമ്പുകുടം'],
  [140, 'vessels', 'nos', 'share', 'Brass or copper montha (kalasham)', 'pichala chembu montha kalasham', 'പിച്ചള അഥവാ ചെമ്പുമൊന്ത (കലശം)', 'The smaller pot used as a kalasham.', 'കലശത്തിനുള്ള ചെറിയ പാത്രം.'],
  [141, 'grains', 'g', 'add', 'Barley (yavam)', 'yavam', 'യവം'],
  [142, 'grains', 'g', 'add', 'Cowpea (vanpayar)', 'vella payar van payar', 'വെള്ളപയർ (വൻപയർ)'],
  [143, 'grains', 'g', 'add', 'Green gram', 'cheru payar', 'ചെറുപയർ', 'Whole, not split.', 'പിളർക്കാത്തത്.'],
  [144, 'grains', 'g', 'add', 'Brown chickpeas', 'pacha kadala', 'പച്ചക്കടല (ബ്രൗൺ)', 'Whole brown chickpeas, not the white kabuli kind.', 'തവിട്ടുനിറമുള്ള കടല; വെള്ളക്കടലയല്ല.'],
  [145, 'grains', 'g', 'add', 'Field beans (puliyavara)', 'puliyavara', 'പുളിയവര', undefined, undefined, 'Confirm the English name'],
  [146, 'grains', 'g', 'add', 'Horse gram', 'muthira', 'മുതിര'],
  [147, 'grains', 'g', 'add', 'Black gram, whole', 'karutha uzhunnu', 'കറുത്ത ഉഴുന്ന് (പൊട്ടാത്തത്)', 'Whole with black skin, not split.', 'തൊലിയുള്ള, പിളർക്കാത്ത ഉഴുന്ന്.'],
  [148, 'liquids', 'g', 'add', 'Butter', 'venna', 'വെണ്ണ', 'Fresh and unsalted.', 'ഉപ്പു ചേർക്കാത്ത പുതിയ വെണ്ണ.'],
  [149, 'idols', 'nos', 'add', 'Coins', 'nanayam', 'നാണയം'],
  [150, 'idols', 'nos', 'add', 'Stone idol', 'kal vigraham', 'കൽവിഗ്രഹം', 'Only on the advice of the priest.', 'പൂജാരിയുടെ നിർദ്ദേശപ്രകാരം മാത്രം.'],
  [151, 'cloth', 'nos', 'person', 'Mundu for changing into', 'maran mundu', 'മാറാൻ മുണ്ട്', undefined, undefined, 'Handwritten on the sheet; confirm the reading'],
  [152, 'leaves', 'kg', 'add', 'Tulsi', 'thulasi tulasi', 'തുളസി', 'Cleaned; buy fresh on the day.', 'വൃത്തിയാക്കിയത്; അന്നേ ദിവസം വാങ്ങുക.'],
  [153, 'leaves', 'nos', 'add', 'Lotus', 'thamara', 'താമര', 'Buy fresh on the day.', 'അന്നേ ദിവസം വാങ്ങുക.'],
  [154, 'leaves', 'kg', 'add', 'Thechi (ixora) or arali (oleander)', 'thechi arali', 'തെച്ചി അല്ലെങ്കിൽ അരളി', 'Arali is poisonous if eaten; keep it away from children, food and prasadam.', 'അരളി വിഷമുള്ളതാണ്; കുട്ടികളിൽ നിന്നും ഭക്ഷണത്തിൽ നിന്നും പ്രസാദത്തിൽ നിന്നും അകറ്റി വയ്ക്കുക.'],
  [155, 'leaves', 'kg', 'add', 'Rose flowers', 'rose', 'റോസ്', 'Cleaned; buy fresh on the day.', 'വൃത്തിയാക്കിയത്; അന്നേ ദിവസം വാങ്ങുക.'],
  [156, 'leaves', 'mulam', 'add', 'Jasmine garland', 'mullapoo mala', 'മുല്ലപ്പൂമാല', 'Sold by the mulam (forearm length).', 'മുഴം കണക്കിൽ വാങ്ങുക.'],
  [157, 'leaves', 'nos', 'add', 'Garland, half foot', 'ara adi mala', '½ അടി മാല'],
  [158, 'leaves', 'nos', 'add', 'Garland, one foot', 'oru adi mala', '1 അടി മാല'],
];

export const MATERIALS: Material[] = ROWS.map(([id, category, unit, combine, en, tl, ml, tipEn, tipMl, check]) => ({
  id, category, unit, combine, en, tl, ml, tipEn, tipMl, check,
}));

// Units offered for a material: g/kg and ml/l go together, anything else stands alone.
// Items sold in other ways too are listed here (material id → additional units).
const ALSO_SOLD_IN: [ids: number[], units: Unit[]][] = [
  [[1, 3, 4, 8, 9, 10, 13, 19, 20, 29, 30, 31, 34, 73, 74, 76, 77, 91], ['packet']],
  [[11, 32, 40, 48, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 72, 94, 152], ['bundle']],
  [[12, 13, 29, 30], ['box']],
  [[15, 16], ['ml', 'l']],
  [[33, 37, 38, 39, 45, 46, 76, 84, 104], ['g', 'kg']],
  [[7, 49, 56, 70, 71, 98], ['handful']],
  [[37, 38, 39], ['hand']],
  [[34, 42, 49, 69, 90, 92, 93, 105, 109, 112, 155, 156], ['nos']],
  [[44], ['mulam']],
  [[56], ['g']],
  [[79, 130, 131, 133, 134, 136], ['metre']],
  [[97], ['pan']],
];

/** The units to offer for a material. `current` stays in the list even if it is an unusual one. */
export function unitsFor(m: { id: number; unit: Unit }, current?: Unit): Unit[] {
  const allowed = new Set<Unit>([m.unit, ...(current ? [current] : [])]);
  for (const [ids, units] of ALSO_SOLD_IN) if (ids.includes(m.id)) units.forEach((u) => allowed.add(u));
  if (allowed.has('g') || allowed.has('kg')) allowed.add('g').add('kg');
  if (allowed.has('ml') || allowed.has('l')) allowed.add('ml').add('l');
  return UNITS.filter((u) => allowed.has(u));
}

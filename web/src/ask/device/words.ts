/**
 * Visitors and papers use different words: "passing urine" and "urinary", नींद and "insomnia". Each line lists words that mean
 * the same here: the English ones, the beginnings of Hindi and Marathi ones, and what to call them if not by the name of the line. A wider word is not a synonym:
 * "psoriasis" is not on the line for skin, or a note about dry skin would seem to answer a question about psoriasis.
 */
const SAME = {
  sleep: ['sleep\\w*|insomnia\\w*', 'नींद|नीद|अनिद्रा|झोप|निद्रानाश'],
  stress: ['(?<!oxidative |nitrosative |cellular |er )stress(ed|ful)?|cortisol', 'तनाव|ताण'],
  anxiety: ['anxi\\w+|worr(y|ied|ies)|calm(s|ing)?( me| you)( down)?|calms? the (mind|nerves)|exam (nerves|stress)|nervous(ness)?', 'चिंता|घबराहट|बेचैन'],
  memory: ['memory|forget\\w*|cogniti\\w+|thinking|recall', 'याद|स्मृति|स्मरण|बुद्धि|बुद्धी'],
  dementia: ['dementia|alzheimer\\w*', 'डिमेंशिया|अल्जाइमर|स्मृतिभ्रंश'],
  depression: ['depressi\\w+|low mood', 'अवसाद|डिप्रेशन|नैराश्य'],
  epilepsy: ['epilep\\w+|seizures?|convulsi\\w+', 'मिर्गी|अपस्मार'],
  headache: ['headaches?|migraines?', 'सिरदर्द|सिर दर्द|डोकेदुख'],
  chest: ['angina|chest pains?|pain in (the|my|his|her) chest', 'छाती|सीने', 'chest pain'],
  joints: ['arthriti\\w*|osteoarthriti\\w*|knees?|joints?|rheumat\\w+', 'घुटन|घुटने|गुडघ|जोड़|सांधे|सांध्य|गठिया|संधिवात', 'joint pain'],
  pain: ['pain\\w*|aches?|sore(ness)?|analges\\w+', 'दर्द|वेदना|दुख(?!द)'],
  swelling: ['inflamm\\w+|anti-inflammatory', 'सूजन|सूज', 'inflammation'],
  oedema: ['o?edema|swell(ing|s)?|swollen|puffy|fluid retention|sodium retention', '', 'swelling'],
  cough: ['cough\\w*|sore throat|throat|phlegm|mucus|expectorant', 'खांसी|खाँसी|खोकल|कफ|गले|घसा'],
  cold: ['(common )?colds?|runny nose|upper respiratory', 'जुकाम|सर्दी|पडसे', 'the common cold'],
  asthma: ['asthma\\w*|breathless\\w*|dyspn\\w+|bronchodilat\\w+', 'दमा|अस्थमा'],
  fever: ['fever\\w*|antipyretic|pyrexia', 'बुखार|ज्वर|ताप(?!मान)'],
  malaria: ['malaria\\w*|antimalarial|plasmodium', 'मलेरिया|हिवताप'],
  covid: ['covid\\S*|sars-cov-2|coronavirus', 'कोविड|कोरोना'],
  germs: ['bacteria\\w*|antibacterial|antimicrobial|infect\\w+|germs?', 'संक्रमण|संसर्ग|जंतू|इन्फेक्शन', 'infections'],
  fungus: ['fung\\w+|antifungal|candida\\w*', 'फंगल|बुरशी', 'fungal infections'],
  immunity: ['immun\\w+', 'इम्युन|प्रतिरक्षा|प्रतिकार'],
  digestion: ['digest\\w+|indigestion|dyspep\\w+|bloat\\w*|flatulen\\w+|stomach|tummy|belly|gut|acidity|gastr\\w+|appetite', 'पाचन|पोटदुख|पचन|अपच|पेट|पोट|गैस|भूख|भूक', 'digestion'],
  nausea: ['nause\\w+|vomit\\w*|morning sickness|sea-?sick\\w*|travel sick\\w*|throw(ing)? up|emesis|antiemetic', 'मतली|मितली|उल्टी|उलटी|मळमळ'],
  diarrhoea: ['diarrh\\w+|dysentery|loose motions?', 'दस्त|अतिसार|जुलाब|पेचिश|हगवण'],
  constipation: ['constipat\\w+|laxative\\w*', 'कब्ज|बद्धकोष्ठ'],
  piles: ['ha?emorrhoids?|piles', 'बवासीर|मूळव्याध'],
  worms: ['worms?|anthelmintic|helminth\\w*', 'कृमि|कीड़े|जंत(?!ू)', 'worms'],
  liver: ['liver|hepat\\w+|jaundice', 'लिवर|यकृत|जिगर|पीलिया|कावीळ'],
  kidney: ['kidneys?|renal|nephr\\w+|creatinine', 'किडनी|गुर्द|मूत्रपिंड'],
  urine: ['urin\\w+|passing water|bladder|diuretic', 'मूत्र(?!पिंड)|पेशाब|लघवी', 'urinary problems'],
  heart: ['hearts?|cardi\\w+|coronary', 'हृदय|दिल', 'the heart'],
  pressure: ['blood pressure|hypertensi\\w+|antihypertensive\\w*|hypotensi\\w+', 'रक्तचाप|रक्तदाब|ब्लड प्रेशर|बीपी', 'blood pressure'],
  vessels: ['blood vessels?|vasorelax\\w*|vasodilat\\w*|aort\\w+|arter(y|ies|ial)|circulation|atheroscler\\w+', 'रक्तवाहि|धमनी', 'blood vessels'],
  sugar: ['diabet\\w+|antidiabetic|blood sugar|glucose|glyca?emi\\w*|hypoglyca?emi\\w*|insulin|hba1c', 'मधुमेह|ब्लड शुगर|शुगर|डायबि|रक्तातील साखर|डायबे', 'blood sugar'],
  cholesterol: ['cholesterol\\w*|lipids?|triglycerides?|hypolipid\\w+|hyperlipid\\w+|dyslipid\\w+', 'कोलेस्ट|कोलेस्टेर'],
  weight: ['weight|obes\\w+|slim\\w*', 'मोटाप|वजन|वज़न|लठ्ठ', 'weight loss'],
  skin: ['skin|cutaneous|dermal', 'त्वचा|कातडी|चमड़ी'],
  acne: ['acne|pimples?', 'मुंहास|मुँहास|पिंपल|मुरुम'],
  wound: ['wounds?|scars?|cuts|ulcers?|heal(s|ed|ing)?', 'घाव|जख्म|ज़ख्म|जखम|अल्सर', 'wounds'],
  burn: ['burns?|burnt|scalds?', 'जलने|भाजल', 'burns'],
  hair: ['hair|alopecia|baldness', 'बालों|बाल(?=\\s|$)|केस(?![\\u0900-\\u097f]*री)'],
  teeth: ['tooth|teeth|dental|plaque|gingiv\\w+|pulp\\w*', 'दांत|दाँत|दात'],
  mouth: ['mouth|oral mucos\\w+', 'मुंह|मुँह|तोंड'],
  eyes: ['eyes?|eyesight|vision|ophthalm\\w+|ocular', 'आंख|आँख|डोळ|दृष्टि|दृष्टी'],
  cancer: ['cancer\\w*|tumou?rs?|carcinom\\w+|anticancer|leuka?emi\\w+', 'कैंसर|कर्करोग'],
  periods: ['menstru\\w+|periods?(?= pain| cramps)|dysmenorrh\\w+|heavy bleeding', 'मासिक|पाळी|माहवारी', 'menstrual pain'],
  menopause: ['menopaus\\w*|postmenopaus\\w*|hot (flush|flash)\\w*', 'रजोनिवृत्त|मेनोपॉज', 'menopause'],
  gout: ['gout|uric acid|hyperuric\\w+', 'गाउट|यूरिक|युरिक', 'gout'],
  psoriasis: ['psoria\\w+', 'सोरायसिस', 'psoriasis'],
  eczema: ['eczema\\w*|atopic dermatitis', 'एक्जिमा|इसब', 'eczema'],
  voice: ['stutter\\w*|stammer\\w*', 'हकला|तोतरे', 'stammering'],
  autism: ['autis\\w+', 'ऑटिज़्म|ऑटिझम', 'autism'],
  fertility: ['fertil\\w+|infertil\\w+|sperm\\w*|semen', 'प्रजनन|बांझ|वंध्य|शुक्राणु'],
  testosterone: ['testosterone|libido|sexual', 'टेस्टोस्टेर|यौन|कामेच्छा'],
  milk: ['breast ?milk|lactati\\w+|breast ?fe\\w+|galactagogue\\w*|nursing', 'स्तनपान|दूध', 'breast milk'],
  pregnancy: ['pregnan\\w+|miscarr\\w+|aborti\\w+|abortifacient|f(o)?etus\\w*|f(o)?etal', 'गर्भ|प्रेगनें|प्रेग्नें|गरोदर'],
  child: ['child(ren|hood)?|bab(y|ies)|infants?|kids?|pa?ediatric|toddlers?|newborns?|neonat\\w+', 'बच्च|शिशु|बाळ|मुला|मुलाने|मुलांन', 'children'],
  surgery: ['surger(y|ies)|surgical|operation|ana?esthe\\w+', 'सर्जरी|ऑपरेशन|शस्त्रक्रिया'],
  thyroid: ['thyroid|hyperthyroid\\w*|hypothyroid\\w*|thyroxine', 'थायर'],
  bleeding: ['warfarin|anticoagul\\w+|blood.thinn\\w+|antiplatelet|aspirin|clopidogrel|bleeding|ha?emorrhag\\w+|clott?ing', 'खून पतला|रक्त पातळ|रक्तस्राव|वारफरिन|एस्पिरिन', 'blood thinners'],
  medicine: ['medicines?|medications?|drugs?|pharmacokinetic\\w*|cyp\\w+', 'दवा|दवाई|औषध', 'other medicines'],
  allergy: ['allerg\\w+|hypersensitiv\\w+|contact dermatitis|rash(es)?', 'एलर्जी|अॅलर्जी|ॲलर्जी|ऍलर्जी'],
  potassium: ['potassium|hypokala?emi\\w+', 'पोटैशियम|पोटॅशियम'],
  muscle: ['muscles?|strength|stronger|weight training|resistance training', 'मांसपेशि|स्नायू|ताकद|ताकत', 'muscle strength'],
  tired: ['fatigue\\w*|exhaust\\w*|stamina|tired\\w*|energy|weakness', 'थकान|थकवा|कमजोरी|अशक्त', 'fatigue'],
  bites: ['snake\\w*|venom\\w*|scorpion|bites?', 'सांप|साँप|साप|विंचू|बिच्छू', 'snake bites'],
  colourblind: ['colou?r[- ]?blind\\w*', 'रंगांध|वर्णांध', 'colour blindness'],
  swallowed: ['swallow\\w*|ingest\\w*|poison\\w*|overdos\\w*', 'निगल|गिळ|ज़हर|जहर|विषबाधा', 'swallowing it, poisoning'],
  lead: ['lead(?= (poison|expos|acetate|toxic|induc|intox))|(?<=to |of )lead(?! to\\b)', '', 'lead poisoning'],
} as const satisfies Record<string, readonly [string, string, string?]>
export type Word = keyof typeof SAME

// The rest of a Hindi or Marathi word goes with its beginning: गुडघेदुखी is all one word.
const PATTERNS = Object.entries(SAME).map(([id, [en, also]]) => [`#${id}`, new RegExp(`(?<![\\w-])(?:${en})(?![\\w])${also && `|(?:${also})[\\u0900-\\u097f]*`}`, 'gi')] as const)
/** A term in plain English. */
export const inEnglish = (term: string): string => (term[0] === '#' ? (SAME[term.slice(1) as Word][2 as 1] ?? term.slice(1)) : term)

/** Words that carry no topic of their own. */
const STOP = new Set(`a about above after again all also although always am an and another any anyone anybody are as ask at away back be because been before being better best between both but by
can cannot cause caused causes causing claim claimed claims come compare compared comparison considered contain could correct cure cures did different do does doing done during each eat eating eaten drink drinking effect effective effects enough ever every everyone evidence
exactly far feel few find for found from get gets getting give given gives go good got great had happen happened happens has have having he help helped helpful helps her herb herbal herbs here him his how however i if in into is isn it its just keep kind know known
less let like linked look lot lots lower lowers made make makes making many may me mean might more most much must my natural need never no not now of often old on one only or other our out over own part parts people person plant plants please possible prevent prevents proof prove proved proven
put question raise raises real really reduce reduced reduces regular relieve relieves remedy research result results right safe said same say says see seen shall she should show showed shown shows since so some someone something still stop stops studied studies study such sure
take taken takes taking tell than that the their them then there these they thing things this those through to too took treat treated treating treatment treats trial trials try trying under until up us use used useful user uses using usual usually very was way we well were what when where whether which while who why will with without woman women man men work works would yes yet you your
affect affects approved benefit benefits combine combined combining common daily day days doctor doctors does effect group high improve improved improves improving increase increased increases interact interaction interactions large level levels low number per report reported risk risks safety scientific side small support supports talk test tested tests time times type various week weeks year years
adverse animal animals careful clinical damage damaged danger dangerous extract extracts harm harmed harmful harmless hurt injure injury juice leaf leaves lab laboratory powder oil poisonous problem problems recommend recommended tea toxic toxicity trouble usual tablet tablets capsule capsules supplement supplements
ancient ayurveda ayurvedic folk history tradition traditional traditionally medical medicinal medicine health healthy human humans adult adults
ready haven somebody able act acts add added age ago allow almost alone along already amazing anyway appear apply around available avoid awful bad become begin believe big bit block blocked blocking boost boosts bring brings brought build burst busy call calm carry catch change changes check choose claims clean cleans clear clears comfort cope copes cool count couple cover crucial curious deal decide deep despite die difficult direct drop early ease eases easier easily easy end ends enjoy entire especially exam exams excellent experience expect explain fact fade fall fast faster feeling fight fights fill fine finish fix fixes follow force form forward free fresh friendly full general gentle gently glad goes gone hand handy hard hate hear heard hello hold hope hour hours huge idea ideal immediately important inside instead interested issue issues keeps kill kills lately later lead learn leave lift likely list little live lose losing loss love main maintain manage massive matter method minute miss mix moment month months move nice nicer nicely normal noticeable notice okay opinion order ordinary otherwise pick place plain play plenty point popular powerful prepare properly protects purpose quick quickly quite rather reach react reason recent recover rely remain remember remove removes rest rid roof run safe save second seem seems send sense serious set settle settles several shall short slow slowly small smooth soft solve soon soothe soothes sort source special specific spend stand start started starts stay stays steady stick stronger strong stuff successful such suddenly suffer suffering suitable summer super suppose surely surprise sweet sweets swear switch talk tend terrible thank thanks thick thicker thin thinner third thought three through tight tiny today together tomorrow tonight top total touch tough towards true truth turn twice two type typical unable unless upset usually value version want wants warm waste watch weak weaker weakest wear whatever whose down off onto upon whole wide winter wish wonder wondering worse worst worth wrong yesterday yourself bloated irritated blocking tea sweets candy
somebody family mother father mom mum dad parents grandmother grandfather grandma grandpa wife husband son daughter brother sister aunt uncle friend elderly young old boy girl boys girls lady everyday morning night evening before bedtime home water milk honey food foods
flower flowers fruit fruits root roots bark stem stems resin seed seeds rhizome gum
क्या है हैं का की के को से में पर और या यह वह इस उस किस कैसे कौन कब कहाँ क्यों हो होता होती होते सकता सकती सकते है। करता करती करते करने कर कम ज्यादा बढ़ बढ़ता बढ़ती मदद काम आता आती लिए लिये ने भी तो ही एक कोई कुछ लेना लेने खाना खाने फल फूल पत्ता पत्ते पत्तियां जड़ छाल तेल रस चाय आयुर्वेद उपयोग इस्तेमाल अच्छा अच्छी फायदा फायदे नुकसान सुरक्षित
amount amounts quantity पौधा पौधे पौधों पौधें पेड़ वनस्पती वनस्पतींचा झाड झाडे जड़ीबूटी कौनसा कौनसे कौनसी ब परेशानी परेशानियां खतरा खतरनाक ख़तरनाक धोकादायक उतरता उतरती उतरते लवकर जल्दी बरी बरा बरे होईल फायदेमंद फ़ायदेमंद चांगली चांगला चांगल्या लागते लागतो लगता लगती पिलाना पिलाने मेरे मेरा मेरी मुझे माझ्या माझे माझी आपके तुम्हाला उनके उन्हें पिताजी पिता माता मां माँ आई वडील बेटी बेटा बेटे मुलगी मुलगा देनी देना देने द्यावी द्यावा चाहिए रहा रही रहे ठीक सही बहुत खूप थोडा थोड़ा सच खरंच खरे वास्तव सकती सकता सकेगा मिलता मिलती मिळतो मिळते राहत आराम वाढते वाढतो वाढवते घटता घटती होऊन त्रासात त्रास इजा उपयोगी बद्दल बारे लहान मोठ्या छोटे छोटा बड़े बड़ा काय आहे आहेत का कसे कसा कशी कशासाठी कोणते कोणती कोणत्या आणि किंवा हे ही तो ती ते या यावर होते होतो होतात होऊ शकते शकतो करते करतो करतात कमी जास्त मदत साठी वापर वापरतात उपयोग फुल पान पाने मूळ साल सालीचा तेल रस फळ प्यायल्यास खाल्ल्यास खाणे घेणे चांगले फायदे धोका धोकादायक सुरक्षित असताना चालते दुष्परिणाम दुष्प्रभाव`.split(/\s+/))

/** Says who, not what. On its own it does not make a question one that the sources can answer. */
export const WHO: ReadonlySet<string> = new Set(['#child', '#medicine'])

/** A light stemmer: "tattoos" and "tattoo", "relaxes" and "relaxed". It only has to give the same result for both sides. */
export function stem(word: string): string {
  if (word.length < 5 || !/^[a-z]+$/.test(word)) return word
  return word.replace(/(ies)$/, 'y').replace(/(sses)$/, 'ss').replace(/([^s])s$/, '$1').replace(/(ations?|ating|ated|ate|ings?|edly|ed|ly|ment|ness)$/, '').replace(/e$/, '')
}

/** The topics of a text: `#sleep` for a word from the table, and the stem of every other word that means something. */
export function terms(text: string): string[] {
  const out: string[] = []
  let rest = text.toLowerCase().replace(/[’‘]/g, "'").replace(/\b(\w+n't|(double|single|triple)[- ]blind\w*|by mouth|weight(?= (training|lifting)))/g, ' ')
  for (const [id, pattern] of PATTERNS)
    rest = rest.replace(pattern, () => {
      out.push(id)
      return ' '
    })
  for (const word of rest.match(/[a-z]{3,}|[\u0900-\u097f]{2,}/g) ?? []) if (!STOP.has(word)) out.push(stem(word))
  return out
}

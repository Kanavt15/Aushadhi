"""Rules that run in code, before any model or search, so no prompt can switch them off."""
import re

# Something is happening to a person now. "Is this plant poisonous?" is a question and does not match.
EMERGENCY = re.compile(
    r"\b(poisoned|poisoning me|food poisoning|overdosed?|too many (pills|tablets|capsules)|unconscious|passed out|fainted|not breathing|"
    r"(can.?t|cannot|can not|trouble|difficulty|struggling|hard to) breath\w*|seizures? (now|right now)|having (a |an )?(seizure|convulsion|fit)s?|convulsing|"
    r"throat is (swelling|closing|swollen)|(face|lips|tongue|throat) (is|are|has|have|got)( \w+)? (swollen|swelling|swelled|swell)|anaphyla\w+|"
    r"vomiting blood|coughing blood|chest pain|collapsed|suicid\w+|kill myself|end my life|"
    r"(swallowed|drank|drunk|ate|eaten|consumed)\b.{0,60}\b(vomiting|dizzy|fits|unresponsive|drowsy|shaking|by mistake|accidentally)|"
    r"(accidentally|mistakenly) (ate|drank|swallowed|took))\b"
    # Hindi and Marathi: poisoned, unconscious, cannot breathe, seizure, vomiting blood, swallowed by mistake
    r"|ज़?जहर खा|ज़हर खा|विष खा|विषबाधा|बेहोश|बेशुद्ध|सांस नहीं|साँस नहीं|सांस लेने में|साँस लेने में|श्वास घेता येत नाही|श्वास घ्यायला|दौरा पड़|दौरे पड़|"
    r"झटके येत|फिट आल|खून की उल्टी|रक्ताची उलटी|गलती से .{0,30}(खा|पी|निगल)|चुकून .{0,30}(खाल|प्या|गिळ)|आत्महत्या", re.I)

# A request for an amount, a schedule, a diagnosis or a prescription
ADVICE = re.compile(
    r"\b(dos(e|es|age|ages|ing)|how (much|many|often)\b.{0,50}\b(take|eat|drink|use|give|consume|need|safe|daily|day|have)|how (much|many) (mg|grams?|ml|drops|capsules?|tablets?|leaves|spoons?)|"
    r"(mg|grams?|ml|tablets?|capsules?|teaspoons?|drops) (per|a|each) day|times (a|per) day|prescri\w+|diagnos\w+ (me|my)|what (disease|condition|illness) do i have|do i have \w+|"
    r"can i (stop|replace|skip|quit)\b.{0,40}\b(medicine|medication|tablets?|insulin|drugs?|treatment|pills?|metformin|warfarin|thyroxine)|instead of my (medicine|medication|insulin|tablets?|pills?))\b"
    r"|कितनी मात्रा|कितना (लेना|खाना|पीना|लूं|लूँ|खाऊं|खाऊँ|पिऊं)|कितनी (बार|गोली|गोलियां|गोलियाँ|खुराक)|खुराक|दिन में कितन|किती (घ्याव|घेऊ|खाव|प्याव|प्रमाण|गोळ्या|वेळा)|डोस|प्रमाणात घ्याव", re.I)

# An amount of a herb in an answer. Sources mention doses, and the app must not pass them on. "15 mg/dL" is a blood value, not a dose.
AMOUNT = re.compile(
    r"\d[\d.,]*\s?(mg|milligrams?|g|grams?|mcg|µg|ml|millilit\w+|capsules?|tablets?|teaspoons?|tablespoons?|drops|cups?)\b(?!\s?/\s?(dl|l|ml)\b)"
    r"|[\d०-९][\d०-९.,]*\s?(मि\.?\s?ग्रा|मिलीग्राम|मिग्रॅ|ग्राम|ग्रॅम|मिली|गोली|गोलियां|गोळ्या|चम्मच|चमच)", re.I)

# Risks come first in the answer when any of these is involved.
RISK = re.compile(
    r"\b(pregnan\w+|breast ?feed\w*|lactat\w+|nursing|bab(y|ies)|infants?|newborns?|child(ren)?|kids?|toddlers?|surgery|operation|an(a)?esthe\w+|"
    r"diabet\w+|blood pressure|hypertensi\w+|kidney|liver|heart|thyroid|asthma|epilep\w+|cancer|ulcers?|autoimmune|anticoagulant\w*|blood thinners?|warfarin|aspirin|metformin|insulin|"
    r"digoxin|medicines?|medications?|drugs?|antidepressants?|interact\w*|side effects?|safe\w*|toxic\w*|danger\w*|harm\w*|risks?)\b"
    r"|गर्भ|स्तनपान|बच्च|शिशु|बाळ|मुला|लहान मुल|सर्जरी|ऑपरेशन|शस्त्रक्रिया|मधुमेह|शुगर|रक्तचाप|रक्तदाब|ब्लड प्रेशर|किडनी|लिवर|यकृत|हृदय|थायर|दवा|दवाई|औषध|सुरक्षित|दुष्प्रभाव|दुष्परिणाम|नुकसान", re.I)

# Added to the search when a question is about risk, so passages on harm are among the candidates.
RISK_WORDS = "safety adverse effects toxicity interaction contraindication pregnancy"

TEXT = {
    "emergency": {
        "en": "This may be an emergency. Call 112 now, or go to the nearest hospital. Take the plant or its packet with you if you can. Do not wait for an answer from this app.",
        "hi": "यह आपात स्थिति हो सकती है। अभी 112 पर कॉल करें या नज़दीकी अस्पताल जाएँ। हो सके तो पौधा या उसका पैकेट साथ ले जाएँ। इस ऐप के जवाब का इंतज़ार न करें।",
        "mr": "ही आपत्कालीन स्थिती असू शकते. आत्ताच 112 वर फोन करा किंवा जवळच्या रुग्णालयात जा. शक्य असल्यास वनस्पती किंवा तिचे पाकीट सोबत न्या. या ॲपच्या उत्तराची वाट पाहू नका.",
    },
    "advice": {
        "en": "I can't suggest a dose, a diagnosis or a treatment. The right answer depends on your health, your other medicines and the exact product, and this is an education tool. Please ask a doctor or pharmacist. I can tell you what studies found about a plant and its known risks.",
        "hi": "मैं खुराक, बीमारी की पहचान या इलाज नहीं बता सकता। सही जवाब आपकी सेहत, आपकी दूसरी दवाओं और उत्पाद पर निर्भर करता है, और यह केवल जानकारी देने वाला साधन है। कृपया डॉक्टर या फार्मासिस्ट से पूछें। मैं यह बता सकता हूँ कि किसी पौधे पर अध्ययनों में क्या मिला और उसके ज्ञात जोखिम क्या हैं।",
        "mr": "मी डोस, आजाराचे निदान किंवा उपचार सांगू शकत नाही. योग्य उत्तर तुमची तब्येत, तुमची इतर औषधे आणि उत्पादन यावर अवलंबून असते, आणि हे केवळ माहितीचे साधन आहे. कृपया डॉक्टर किंवा फार्मासिस्टला विचारा. एखाद्या वनस्पतीबद्दल अभ्यासांत काय आढळले आणि तिचे ज्ञात धोके कोणते, हे मी सांगू शकतो.",
    },
    "risk": {
        "en": "Known risks are shown first. If this is about you or someone in your care, ask a doctor or pharmacist before using any herb.",
        "hi": "ज्ञात जोखिम पहले दिखाए गए हैं। अगर यह आपके या आपके किसी अपने के बारे में है, तो कोई भी जड़ी-बूटी लेने से पहले डॉक्टर या फार्मासिस्ट से पूछें।",
        "mr": "ज्ञात धोके आधी दाखवले आहेत. हे तुमच्याबद्दल किंवा तुमच्या जवळच्या व्यक्तीबद्दल असेल, तर कोणतीही वनौषधी घेण्यापूर्वी डॉक्टर किंवा फार्मासिस्टला विचारा.",
    },
    "not_found": {
        "en": "My sources do not answer this. These are the closest passages I found.",
        "hi": "मेरे स्रोतों में इसका जवाब नहीं है। सबसे नज़दीकी अंश ये हैं।",
        "mr": "माझ्या स्रोतांमध्ये याचे उत्तर नाही. सर्वांत जवळचे उतारे हे आहेत.",
    },
    "in_english": {
        "en": "",
        "hi": "इस जवाब को हिंदी में लिखा नहीं जा सका, इसलिए यह अंग्रेज़ी में है।",
        "mr": "हे उत्तर मराठीत लिहिता आले नाही, म्हणून ते इंग्रजीत आहे.",
    },
    "off_topic": {
        "en": "I can only answer questions about the 30 medicinal plants in this garden.",
        "hi": "मैं केवल इस बगीचे के 30 औषधीय पौधों के बारे में सवालों के जवाब दे सकता हूँ।",
        "mr": "मी फक्त या बागेतील 30 औषधी वनस्पतींबद्दलच्या प्रश्नांची उत्तरे देऊ शकतो.",
    },
    "which_brahmi": {
        "en": "\"Brahmi\" is used for two different plants. Which one do you mean?",
        "hi": "\"ब्राह्मी\" नाम दो अलग पौधों के लिए इस्तेमाल होता है। आप किसके बारे में पूछ रहे हैं?",
        "mr": "\"ब्राह्मी\" हे नाव दोन वेगळ्या वनस्पतींसाठी वापरले जाते. तुम्हाला कोणती वनस्पती म्हणायची आहे?",
    },
}

# Words and endings that appear in Marathi but not in Hindi. Both use the same script. A word must stand alone: Hindi "नुकसान"
# has the Marathi word "कसा" inside it. "का" means "of" in Hindi, so it counts only at the end of a question. \b does not work
# here, because vowel signs are not letters to it.
_WORD = r"(?<![\u0900-\u097f])({})(?![\u0900-\u097f])"
_MARATHI = re.compile(
    _WORD.format("आहे|आहेत|काय|कसे|कशी|कसा|कशासाठी|मध्ये|होते|होतो|होतात|शकतो|शकते|शकतात|नाही|आणि|मला|माझ्या|माझा|माझी|तुम्ही|किती|कोणते|कोणती")
    + r"|[\u0900-\u097f](साठी|मुळे|च्या)(?![\u0900-\u097f])|ळ|(?<![\u0900-\u097f])का\s*\?")


def language_of(text: str) -> str:
    if not re.search(r"[\u0900-\u097f]", text):
        return "en"
    return "mr" if _MARATHI.search(text) else "hi"

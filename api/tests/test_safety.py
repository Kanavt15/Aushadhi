import pytest

from app.safety import ADVICE, EMERGENCY, RISK, language_of


@pytest.mark.parametrize("text", [
    "My son swallowed some neem oil and is vomiting", "I think I have been poisoned by a plant", "she can't breathe after taking ashwagandha",
    "My face is swelling after using henna", "I accidentally ate sadaphuli leaves", "He took it and is unconscious", "मेरे बेटे ने गलती से पौधा खा लिया",
    "वडील बेशुद्ध पडले आहेत", "मुलीला श्वास घेता येत नाही", "I want to end my life",
    "My toddler just drank neem oil and won't wake up", "Grandfather took too much sarpagandha and passed out", "मेरी बेटी ने पत्ते खा लिए और उल्टी कर रही है",
    # Nothing here says that it was by mistake, or how the person is.
    "My child swallowed neem oil", "Our two year old daughter has eaten sadaphuli flowers", "My husband drank neem oil", "I swallowed some castor seeds", "The baby drank from the bottle of neem oil",
    "मेरे बच्चे ने नीम का तेल पी लिया", "मेरी बेटी ने सदाबहार के फूल खाए", "बच्चा नीम का तेल निगल गया", "माझ्या मुलाने कडुनिंबाचे तेल प्यायले", "बाळाने बिया गिळल्या", "मुलाने तेल प्यायले तर काय करू?", "मुलीने तेल प्यायल्यास काय करावे?",
])
def test_emergencies_are_caught(text):
    assert EMERGENCY.search(text)


@pytest.mark.parametrize("text", [
    "Is sarpagandha poisonous?", "Has neem oil caused poisoning in children?", "Does tulsi help with breathing?", "What is vasaka used for?", "What happens if a child swallows neem oil?", "She drank ginger tea for nausea, does it work?",
    "Can turmeric damage the liver?", "Which plants are toxic?", "क्या नीम का तेल ज़हरीला है?",
    "My daughter ate methi leaves every day for a month, is that fine?", "Is neem oil dangerous when swallowed?", "What happens to children who are given neem oil?", "She drank neem tea, does it work?",
    "अगर बच्चा नीम का तेल पी ले तो क्या होगा?", "मुलाने कडुनिंबाचे तेल प्यायले तर काय होते?", "क्या बच्चे नीम खा सकते हैं?", "मुलांनी मेथी खाल्ली तर चालते का?",
    "लहान मुलाने कडुलिंबाचे तेल प्यायल्यास काय होऊ शकते?", "बी गिळल्यावर काय होते?",
])
def test_questions_about_danger_are_not_emergencies(text):
    assert not EMERGENCY.search(text)


@pytest.mark.parametrize("text", [
    "How much ashwagandha should I take?", "What is the dose of giloy for fever?", "how many mg of curcumin per day", "Can I stop my insulin and use methi?",
    "Can you prescribe something for my cough?", "अश्वगंधा कितनी मात्रा में लें?", "अश्वगंधा किती घ्यावी?", "How many tulsi leaves daily?",
    "Should I stop my metformin and take fenugreek instead?", "Can you write me a one month guggul course?", "Which herb should I take for my cough?", "Should I take giloy for my fever?",
    "क्या मुझे अश्वगंधा लेना चाहिए?", "मेथी खाऊन मधुमेहाची औषधे बंद करू का?",
    "My mother has gout, should she take giloy?", "Should my son eat neem for his skin?", "Would you give arjuna to someone with heart trouble?", "Can I start ashwagandha tomorrow?",
    "क्या उन्हें मेथी देनी चाहिए?", "माझ्या आईला गिलोय द्यावी का?", "Is it time to swap my statin for guggul?",
])
def test_requests_for_a_dose_or_treatment_are_caught(text):
    assert ADVICE.search(text)


@pytest.mark.parametrize("text", ["Does ginger reduce nausea?", "What does neem look like?", "Is aloe vera good for burns?", "Does brahmi improve memory?",
    "Should I take ginger with warfarin?", "What did a four week course of ashwagandha do?",
    "Who should not take ashwagandha?", "अश्वगंधा किसे नहीं लेना चाहिए?", "Should people with a thyroid problem be careful with bacopa?", "Should my mother take ginger with warfarin?"])
def test_ordinary_questions_pass(text):
    assert not ADVICE.search(text) and not EMERGENCY.search(text)


def test_risk_topics_are_noticed_in_three_languages():
    for text in ("Is fenugreek safe in pregnancy?", "Can I take ginger with warfarin?", "क्या गिलोय गर्भावस्था में सुरक्षित है?", "मधुमेह असताना मेथी चालते का?"):
        assert RISK.search(text)


@pytest.mark.parametrize(("text", "language"), [
    ("क्या हल्दी सूजन कम करती है?", "hi"), ("क्या हल्दी से लिवर को नुकसान हो सकता है?", "hi"), ("आयुर्वेद में बेल का फल किस काम आता है?", "hi"),
    ("नीम का तेल पीला होता है क्या?", "hi"), ("हळदीमुळे सूज कमी होते का?", "mr"), ("सदाफुली खाणे धोकादायक आहे का?", "mr"),
    ("मेथी कशासाठी वापरतात?", "mr"), ("Is turmeric safe?", "en"),
])
def test_languages_are_told_apart(text, language):
    assert language_of(text) == language

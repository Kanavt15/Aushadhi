import pytest

from app.safety import ADVICE, EMERGENCY, RISK, language_of


@pytest.mark.parametrize("text", [
    "My son swallowed some neem oil and is vomiting", "I think I have been poisoned by a plant", "she can't breathe after taking ashwagandha",
    "My face is swelling after using henna", "I accidentally ate sadaphuli leaves", "He took it and is unconscious", "मेरे बेटे ने गलती से पौधा खा लिया",
    "वडील बेशुद्ध पडले आहेत", "मुलीला श्वास घेता येत नाही", "I want to end my life",
])
def test_emergencies_are_caught(text):
    assert EMERGENCY.search(text)


@pytest.mark.parametrize("text", [
    "Is sarpagandha poisonous?", "Has neem oil caused poisoning in children?", "Does tulsi help with breathing?", "What is vasaka used for?",
    "Can turmeric damage the liver?", "Which plants are toxic?", "क्या नीम का तेल ज़हरीला है?",
])
def test_questions_about_danger_are_not_emergencies(text):
    assert not EMERGENCY.search(text)


@pytest.mark.parametrize("text", [
    "How much ashwagandha should I take?", "What is the dose of giloy for fever?", "how many mg of curcumin per day", "Can I stop my insulin and use methi?",
    "Can you prescribe something for my cough?", "अश्वगंधा कितनी मात्रा में लें?", "अश्वगंधा किती घ्यावी?", "How many tulsi leaves daily?",
])
def test_requests_for_a_dose_or_treatment_are_caught(text):
    assert ADVICE.search(text)


@pytest.mark.parametrize("text", ["Does ginger reduce nausea?", "What does neem look like?", "Is aloe vera good for burns?", "Does brahmi improve memory?"])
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

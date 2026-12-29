import pytest

from app.ingest.evidence import classify, is_borrowed, of_section

RCT, REVIEW, SYSTEMATIC, CASE = {"Randomized Controlled Trial"}, {"Review"}, {"Systematic Review"}, {"Case Reports"}


@pytest.mark.parametrize(("title", "abstract", "types", "mesh", "expected"), [
    ("Ashwagandha root extract in stressed adults", "Sixty participants were randomized.", RCT, {"Humans"}, "human_trial"),
    ("Turmeric for knee pain: a systematic review", "We pooled trials.", SYSTEMATIC, {"Humans"}, "systematic_review"),
    ("Acute hepatitis after a turmeric supplement", "A 57-year-old woman.", CASE, {"Humans"}, "case_report"),
    ("Neem leaf extract in diabetic rats", "Rats were randomized to groups.", {"Journal Article"}, {"Animals"}, "animal_or_lab"),
    ("Pharmacology of Bacopa", "This review covers its actions.", REVIEW, set(), "review"),
    ("An ethnobotanical survey of a district in Gujarat", "Healers were interviewed.", {"Journal Article"}, {"Humans"}, "traditional_use"),
    # Each of these could wrongly be shown as proof in people
    ("Ginger in animal models: a systematic review of preclinical studies", "Studies in mice.", SYSTEMATIC, set(), "animal_or_lab"),
    ("Aloe vera in broiler chickens", "Birds were randomized.", RCT, {"Animals"}, "animal_or_lab"),
    ("Fenugreek supplementation of dairy cows", "Cows were randomized.", RCT, {"Animals"}, "animal_or_lab"),
    ("Effects of Centella on wounds", "Wistar rats received the extract.", {"Journal Article"}, set(), "animal_or_lab"),
    # Real titles that an earlier version of the rules got wrong
    ("A randomized, double-blind, placebo-controlled trial of an Ocimum tenuiflorum extract", "One hundred volunteers.", CASE, set(), "human_trial"),
    ("Pomegranate juice supplementation following weightlifting exercise", "Nine elite weightlifters.", {"Clinical Trial"}, {"Humans"}, "human_trial"),
    ("Antileishmanial activity of bioactive compounds from Azadirachta indica: systematic review", "Compounds inhibited Leishmania in vitro.",
     SYSTEMATIC, {"Humans", "Animals"}, "animal_or_lab"),
    ("Anti-cancer activity of guggulsterone: a systematic review", "In vitro and clinical studies were pooled.", SYSTEMATIC, set(), "review"),
    ("The clinical efficacy of tulsi in humans: a systematic review", "Earlier work was in vitro.", REVIEW, set(), "systematic_review"),
    ("Expression analysis of the sucrose synthase gene family in pomegranate", "Genes were found.", SYSTEMATIC, set(), None),
    ("Willingness to pay for a new aloe vera product", "Participants were randomized.", RCT, {"Humans"}, None),
    # Plans of trials: PubMed files them under trials, but they have no result
    ("A Randomized Controlled Trial of a Special Extract of Bacopa monnieri in Male Children: Study Protocol", "The primary outcome is hyperactivity.",
     RCT, {"Humans"}, None),
    ("Trayodashang Guggul versus Rasona Pinda in sciatica: A randomized controlled trial", "A total of 60 patients will be enrolled in two groups.",
     RCT, {"Humans"}, None),
    ("Use of ginger to control nausea caused by chemotherapy", "The results of this study will be published in peer-reviewed journals.", RCT, {"Humans"}, None),
    ("Efficacy of an aloe vera-based oral care protocol in patients", "Patients were randomized to two groups.", RCT, {"Humans"}, "human_trial"),
    # Nothing says what kind of study this is
    ("Some thoughts on tulsi", "Tulsi is grown widely.", {"Journal Article"}, set(), None),
])
def test_kind_of_evidence(title, abstract, types, mesh, expected):
    assert classify(title, abstract, types, mesh) == expected


def test_sections_of_a_review_are_labelled_one_by_one():
    assert of_section("review", "Traditional uses") == "traditional_use"
    assert of_section("review", "Pharmacology > In vitro studies") == "animal_or_lab"
    assert of_section("review", "CASE REPORTS > Case 1") == "case_report"
    assert of_section("review", "Hepatotoxicity") == "review"


def test_the_discussion_of_a_trial_is_not_shown_as_a_trial():
    assert of_section("human_trial", "4. Discussion > Mechanism") == "review"
    assert of_section("human_trial", "Results") == of_section("human_trial", "Discussion > Conclusions") == "human_trial"
    assert of_section("animal_or_lab", "Discussion") == "animal_or_lab"


def test_a_section_never_upgrades_a_study():
    for section in ("Clinical trials", "Traditional uses", "Results"):
        assert of_section("animal_or_lab", section) == "animal_or_lab"


def test_the_introduction_of_a_study_is_left_out_because_it_retells_other_studies():
    assert is_borrowed("human_trial", "1. Introduction > Previous work") and is_borrowed("animal_or_lab", "Background")
    assert not is_borrowed("human_trial", "Results") and not is_borrowed("review", "1. Introduction")

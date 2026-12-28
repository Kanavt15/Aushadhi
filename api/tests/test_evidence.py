import pytest

from app.ingest.evidence import classify, of_section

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


def test_a_section_never_upgrades_a_study():
    for section in ("Clinical trials", "Traditional uses", "Results"):
        assert of_section("animal_or_lab", section) == "animal_or_lab"

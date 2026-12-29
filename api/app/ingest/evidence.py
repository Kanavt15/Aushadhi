"""Decides what kind of evidence a source is. PubMed's own labels come first, then rules on the title and abstract.

A wrong label here could present a mouse study as proof in people, so an unclear article gets no label and is left out.
"""
import re

ANIMAL_OR_LAB = re.compile(
    r"\b(in[ -]vitro|in[ -]silico|ex[ -]vivo|in[ -]vivo|pre-?clinical|rats?|mice|mouse|murine|rodents?|rabbits?|zebrafish|"
    r"broilers?|chickens?|poultry|laying hens?|piglets?|calves|cattle|cows?|sheep|goats?|fish|drosophila|cell lines?|molecular docking|network pharmacology|"
    r"wistar|sprague|antibacterial activity|antimicrobial activity|antioxidant activity|cytotoxic\w*|nanoparticles?|phytochemical (analysis|profil\w+|screening))\b", re.I)
IN_PEOPLE = re.compile(r"\b(patients?|participants?|volunteers?|women|men|adults|children|subjects|humans?)\b", re.I)
TRIAL = re.compile(r"\b(randomi[sz]ed|placebo[- ]controlled|double[- ]blind|clinical trial|open[- ]label)\b", re.I)
TRIAL_TITLE = re.compile(r"\brandomi[sz]ed\b.*\b(trial|study)\b|placebo[- ]controlled", re.I)
# What a systematic review says when it pooled studies in people, and when it pooled the other kind.
CLINICAL = re.compile(r"\b(trials?|clinical (stud\w+|evidence|outcomes?|efficacy|effects?)|randomi[sz]ed|RCTs?|patients?|participants?|volunteers?|human subjects)\b", re.I)
PRECLINICAL = re.compile(r"\b(in[ -]vitro|in[ -]vivo|pre-?clinical|animal (models?|stud\w+|experiments?)|rodents?|rats?|mice|cell lines?|cancer cells?|apopto\w+|leishmani\w+)\b", re.I)
# Plant biology, manufacturing and market research: real studies, but not about what a plant does to a body.
OFF_TOPIC = re.compile(
    r"\b(willingness to pay|gene family|genome|genetic diversity|transcriptom\w+|transcriptional regulation|biosynthesis|"
    r"in vitro propagation|regeneration system|secondary metabolites|postmortem|horticultur\w+|feed for animals|amino acids in)\b", re.I)
# A paper that only announces a study has no result yet, whatever PubMed files it under.
PLAN = re.compile(
    r"\b(study protocol|protocol (for|of) an?\b|the protocol for|this protocol|(participants|patients|subjects|volunteers|children|adults|women|men) will (be|receive)|"
    r"(outcomes?( variables?| measures?)?|results?( of this (study|trial))?|data) will (be|include)|will be (randomi[sz]ed|randomly|recruited|enrolled))\b", re.I)
TRADITIONAL = re.compile(r"\b(ethno\w+|traditional(ly)?( medicinal)? (use[sd]?|medicine|knowledge)|folk(loric)?|ayurved\w+|historical use)\b", re.I)


def classify(title: str, abstract: str, publication_types: set[str], mesh: set[str]) -> str | None:
    text = f"{title} {abstract}"
    if OFF_TOPIC.search(title) or PLAN.search(text):
        return None
    animals_only = "Animals" in mesh and "Humans" not in mesh
    about_animals = animals_only or bool(ANIMAL_OR_LAB.search(title))
    in_people = bool(IN_PEOPLE.search(text)) or ("Humans" in mesh and "Animals" not in mesh)
    if publication_types & {"Systematic Review", "Meta-Analysis"} or re.search(r"systematic review|meta-analys", title, re.I):
        # A systematic review of animal studies is still animal evidence, and one that mixes both is not proof in people.
        if about_animals:
            return "animal_or_lab"
        if IN_PEOPLE.search(title) or CLINICAL.search(title):
            return "systematic_review"
        if CLINICAL.search(text):
            return "review" if PRECLINICAL.search(text) else "systematic_review"
        return "animal_or_lab" if PRECLINICAL.search(text) else "review"
    if TRIAL_TITLE.search(title) and not about_animals and in_people:
        return "human_trial"  # the title is right where PubMed files a trial under "Case Reports"
    if about_animals and not publication_types & {"Randomized Controlled Trial", "Case Reports"}:
        return "review" if "Review" in publication_types and not animals_only else "animal_or_lab"
    if any("Clinical Trial" in t or t == "Randomized Controlled Trial" for t in publication_types):
        return "human_trial" if in_people and not about_animals else "animal_or_lab"
    if "Case Reports" in publication_types or re.search(r"\bcase (report|series)\b", title, re.I):
        return "animal_or_lab" if about_animals else "case_report"
    if re.search(r"ethno(botan|medic|pharmac)\w+ (survey|study|use)", title, re.I):
        return "traditional_use"
    if "Review" in publication_types or re.search(r"\b(review|overview)\b", title, re.I):
        return "review"
    if ANIMAL_OR_LAB.search(abstract) and not TRIAL.search(text):
        return "animal_or_lab"
    if TRIAL.search(text) and in_people:
        return "human_trial"
    return None


def of_section(article: str, section: str) -> str:
    """A review mixes kinds of evidence, so its sections are labelled one by one. So does the discussion of a trial, which
    compares it with other studies. For an animal study the label stays, because "review" would make it look stronger."""
    if article in ("human_trial", "systematic_review") and re.match(r"[\W\dIVX]*(general )?discussion\b", section, re.I) and "conclusion" not in section.lower():
        return "review"
    if article != "review":
        return article
    if re.search(r"\bcase reports?\b", section, re.I):
        return "case_report"
    if TRADITIONAL.search(section):
        return "traditional_use"
    if ANIMAL_OR_LAB.search(section):
        return "animal_or_lab"
    return "review"


def is_borrowed(article: str, section: str) -> bool:
    """True for the introduction of a study. It retells other people's work, so the label of this study would be wrong for it."""
    return article != "review" and bool(re.match(r"[\W\dIVX]*(introduction|background)\b", section, re.I))

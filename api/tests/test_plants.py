import pytest

from app import plants
from app.plants import only_a_relative


def test_there_are_30_plants_with_names_in_three_languages():
    assert len(plants.NAMES) == 30
    assert all(n["botanical"] and n["en"] and n["hi"] and n["mr"] for n in plants.NAMES.values())


def test_names_are_found_in_each_language_and_in_the_short_botanical_form():
    assert plants.find("Is W. somnifera safe?") == ["ashwagandha"]
    assert plants.find("क्या हल्दी सुरक्षित है?") == ["turmeric"]
    assert plants.find("हळदीचे फायदे काय आहेत?") == ["turmeric"]
    assert plants.find("गुळवेलचा उपयोग") == ["giloy"]


def test_plants_come_in_the_order_they_are_named():
    assert plants.find("Compare neem with aloe vera") == ["neem", "aloe-vera"]


def test_part_of_a_word_is_not_a_name():
    assert plants.find("badminton and gingerbreads") == []


@pytest.mark.parametrize(("title", "relative"), [
    ("Toxic hepatitis induced by Tinospora crispa", True),
    ("Javanese turmeric (Curcuma xanthorrhiza Roxb.)", True),
    ("Tinospora crispa and Tinospora cordifolia compared", False),
    ("Fenugreek (Trigonella foenum-graceum) in rats", False),  # a typing mistake in a real title
    ("Comparison of Centella with flavonoids", False),
    ("Tinospora cordifolia-associated hepatotoxicity", False),
    ("Hibiscus rosa sinensis flowers", False),
    ("Aloe Vera-Fermented Beverage", False),
    ("Ginger for nausea", False),
])
def test_a_related_species_is_not_our_plant(title, relative):
    assert only_a_relative(title) == relative


@pytest.mark.parametrize(("text", "found", "unclear"), [
    ("Does Brahmi improve memory?", ["brahmi"], True),
    ("क्या ब्राह्मी अच्छी है?", ["brahmi"], True),
    ("Does Brahmi (Bacopa monnieri) help?", ["brahmi"], False),
    ("Does Brahmi, I mean Centella asiatica, help?", ["mandukaparni"], False),
    ("Does bacopa help?", ["brahmi"], False),
    ("Is neem safe?", ["neem"], False),
])
def test_brahmi_alone_is_unclear(text, found, unclear):
    assert plants.find_clear(text) == (found, unclear)


def test_the_name_used_in_papers_is_added_when_it_is_missing():
    assert plants.with_paper_name("Does methi help?", ["methi"]) == "Does methi help? (fenugreek)"
    assert plants.with_paper_name("Does Fenugreek help?", ["methi"]) == "Does Fenugreek help?"

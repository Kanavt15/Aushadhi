from app.ingest.kew import AREAS, FORMS, facts, written_out


def test_shortened_words_are_written_out():
    assert written_out("Trop. & Subtrop. Asia", AREAS) == "Tropical and subtropical Asia"
    assert written_out("Africa, Arabian Pen., S. Pakistan to India", AREAS) == "Africa, Arabian Peninsula, southern Pakistan to India"
    assert written_out("as a cultigen from SW. India", AREAS) == "Known only as a cultivated plant, from south-western India"


def test_names_that_only_look_shortened_stay():
    assert written_out("Assam to Indo-China", AREAS) == "Assam to Indo-China"
    assert written_out("subshrub or shrub", FORMS) == "Small shrub or shrub"


def test_the_facts_of_a_row():
    row = {"family": "Zingiberaceae", "lifeform_description": "perennial or rhizomatous geophyte", "climate_description": "wet tropical", "geographic_area": "E. Himalaya to SC. China"}
    assert facts(row) == {
        "family": "Zingiberaceae", "growth": "Perennial that rests as a rhizome under the ground", "climate": "Wet tropical", "native": "Eastern Himalaya to south-central China",
    }

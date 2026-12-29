from app.ingest.glossary import from_mesh, in_mesh, sentences


def test_sentences_stay_whole():
    assert sentences("Lack of blood. It may  cause damage (e.g., to a\n cell). See it.") == ["Lack of blood.", "It may cause damage (e.g., to a cell).", "See it."]


def test_capitals_of_mesh_headings_go_but_abbreviations_stay():
    name, says, url = from_mesh({"D008077": "LDL moves CHOLESTEROL ESTERS."}, "D008077", "LDL")
    assert (name, says) == ("LDL", "LDL moves cholesterol esters.")
    assert url.endswith("ui=D008077")


def test_mesh_records_are_told_from_dictionary_entries():
    assert in_mesh("D056486 liver injury") and not in_mesh("dyspnea")

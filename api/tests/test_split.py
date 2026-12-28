import xml.etree.ElementTree as ET

from app.ingest.split import LIMIT, split

ARTICLE = """<article><front><article-meta><abstract><p>{long} [<xref ref-type="bibr">1</xref>, <xref ref-type="bibr">2</xref>].</p></abstract></article-meta></front>
<body><sec><title>Results</title><p>First. {long}</p><p>Second. {long}</p>
<sec><title>Side effects</title><p>{long}{long}{long}{long}{long}{long}{long}{long}</p></sec></sec>
<sec><title>Materials and methods</title><p>METHODS {long}</p></sec><sec><title>References</title><p>REFS {long}</p></sec></body></article>"""
LONG = "Sleep improved in the group that took the extract for eight weeks. " * 4


def passages():
    return split(ET.fromstring(ARTICLE.format(long=LONG)))


def test_sections_are_kept_apart_and_named():
    assert [p.section for p in passages()][:2] == ["Abstract", "Results"]
    assert {p.section for p in passages()} == {"Abstract", "Results", "Results > Side effects"}


def test_short_paragraphs_of_a_section_join_and_long_ones_split_between_sentences():
    results = [p for p in passages() if p.section == "Results"]
    assert len(results) == 1 and "First." in results[0].text and "Second." in results[0].text
    side = [p for p in passages() if p.section.endswith("Side effects")]
    assert len(side) == 2
    assert all(len(p.text) <= LIMIT and p.text.endswith(".") for p in side)


def test_reference_numbers_leave_no_empty_brackets():
    assert "[" not in passages()[0].text

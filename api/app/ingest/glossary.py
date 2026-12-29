"""Explains the medical words in the notes: uv run python -m app.ingest.glossary

Every explanation is a sentence or two from the NCI Dictionary of Cancer Terms (National Cancer Institute), or where that lacks the word,
from the MeSH thesaurus (National Library of Medicine). Both are in the public domain. Nothing is reworded: each line below only says
which words a visitor may meet, where the explanation is, and which of its sentences are kept. Most of those left out are about cancer.
"""
import json
import re
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import httpx

OUT = Path(__file__).parents[3] / "web" / "src" / "words" / "glossary.json"
NCI = "https://webapis.cancer.gov/glossary/v1/Terms/Cancer.gov/Patient/en/"
MESH = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/"
# What the word looks like in a note (a regular expression) | where it is explained, with a simpler name for a MeSH heading | the sentences to keep, counted from 1
WORDS = r"""
placebos?|placebo-controlled | placebo | 1 2
antioxidants? | antioxidant | 1
oxidative stress | oxidative-stress | 1 2
reactive oxygen species | reactive-oxygen-species | 1 2
free radicals? | free-radical | 1 2
meta-analys[ie]s | meta-analysis | 1 2
systematic reviews? | D000078202 systematic review | 1
randomi[sz]ed(?: controlled| clinical)*(?: trials?)? | randomized-clinical-trial | 1 2
double-blind(?:ed)? | double-blind-study | 1 2
clinical trials? | clinical-trial | 1
control groups? | control-group | 1 2
animal models? | animal-model | 1 2
case reports? | case-report | 1
in vitro | in-vitro | 1 2
in vivo | in-vivo | 1 2
statistically significant(?:ly)?|statistical(?:ly)? significance | statistically-significant | 1 2
dose-dependent(?:ly)? | dose-dependent | 1 2
cytochromes? P450(?: enzymes?)?|CYP\d\w* | cytochrome-p450-enzyme-system | 1 2
adverse (?:events?|effects?|reactions?) | adverse-event | 1 2
contraindicat(?:ed|ions?) | contraindication | 1
(?:herb-)?drug interactions? | drug-interaction | 1
liver injury|hepatotoxic(?:ity)? | D056486 liver injury | 1
acute liver failure | D017114 acute liver failure | 1
liver (?:function )?tests? | liver-function-test | 1 2
(?:alanine )?aminotransferases?|ALT | alanine-transferase | 1 2
bilirubin | bilirubin | 1 2 3
cholesta(?:sis|tic) | cholestasis | 1
cirrhosis | cirrhosis | 1
hepatitis | hepatitis | 1
hepatic | hepatic | 1
jaundice | jaundice | 1 2
creatinine | creatinine | 1 2
kidney stones?|(?:uro|nephro)lithiasis | D007669 kidney stone | 1
diuretics? | diuretic | 1 2
o?edema | edema | 1
hypokal(?:a?emia) | D007008 hypokalemia | 1 2
aldosterone | aldosterone | 1 2 3
hypertensi(?:on|ve) | hypertension | 1 2 3
hypotensi(?:on|ve) | hypotension | 1
tachycardia | tachycardia | 1
isch(?:a)?emi(?:a|c) | ischemia | 1 2
atherosclerosis | D050197 atherosclerosis | 1
cardiomyopath(?:y|ies) | D009202 cardiomyopathy | 1
heart failure | D006333 heart failure | 1
endotheli(?:al|um) | endothelial-cell | 1
platelets? | platelet | 1 2 3
anticoagulants? | anticoagulant | 1 2
LDL|low-density lipoproteins? | D008077 LDL | 3
hyperlipid(?:a?emia|a?emic) | D006949 hyperlipidemia | 1
lipids? | lipid | 1
hypoglyca?emi(?:a|c) | hypoglycemia | 1
hyperglyca?emi(?:a|c) | hyperglycemia | 1 2
HbA1c|glycated ha?emoglobin|ha?emoglobin A1c | D006442 HbA1c | 3
insulin | insulin | 1 2
amylase | amylase | 1
uric acid | uric-acid | 1 2
metabolism | metabolism | 1 2
enzymes? | enzyme | 1
inflammation | inflammation | 1 2
dyspno?ea | dyspnea | 1
asthma | asthma | 1 2
bronchitis | bronchitis | 1
urticaria | urticaria | 1 2
dermatitis | dermatitis | 1
eczemas? | eczema | 1 2
psoriasis | psoriasis | 1
pruritus | pruritus | 1
vitiligo|leucoderma | D014820 vitiligo | 1
topical(?:ly)? | topical | 1
emollients? | emollient | 1 2
astringents? | D001252 astringent | 1
laxatives? | laxative | 1
dyspepsia | dyspepsia | 1
dysentery | D004403 dysentery | 2
gastrointestinal | gastrointestinal | 1 2
ulcers? | ulcer | 1 2
myalgia | myalgia | 1
analgesi(?:a|c|cs) | analgesic | 1
antipyretics? | D058633 antipyretic | 1
sedati(?:ve|ves|on) | sedative | 1
seizures? | seizure | 1 2
epilepsy | epilepsy | 1 2
antidepressants? | antidepressant | 1
serotonin | serotonin | 1 2
cortisol | cortisol | 1 2
acetylcholine | acetylcholine | 1 2
alzheimer(?:['’]?s)?(?: disease)? | alzheimer-disease | 1 2
amyloid | amyloidosis | 1
abortifacients? | D000019 abortifacient | 1
teratogen(?:s|ic|icity)? | D013723 teratogen | 1
lactation | lactation | 1
miscarriages? | miscarriage | 1
spontaneous abortions? | spontaneous-abortion | 1
fet(?:us|uses|al) | fetus | 1
hot flashes | hot-flash | 1
postmenopausal | postmenopausal | 1 2
spermatogenesis | D013091 spermatogenesis | 1
infertility | infertility | 1
antimicrobial | antimicrobial | 1
antibacterial | antibacterial | 1
antifungal | antifungal | 1
Staphylococcus aureus|S\. aureus | D013211 Staphylococcus aureus | 1 2
Escherichia coli|E\. coli | D004926 Escherichia coli | 1 2
Candida albicans | D002176 Candida albicans | 1
apoptosis | apoptosis | 1 2
necrosis | necrosis | 1
myelosuppression | myelosuppression | 1
fibroblasts? | fibroblast | 1
epithelial | epithelial | 1
phosphorylation | phosphorylation | 1
ana?emi(?:a|c) | anemia | 1
flavonoids? | flavonoid | 1
alkaloids? | alkaloid | 1 2
polyphenols?|polyphenolic | polyphenol | 1
tannins? | tannin | 1
extracts? | extract | 1
ayurved(?:a|ic) | ayurveda | 1 2 3
Stevens[ -]Johnson syndrome | D013262 Stevens-Johnson syndrome | 1 2
"""
# Capitals in MeSH mark its other headings. These words are written in capitals anyway.
CAPITALS = {"LDL", "HDL", "HB", "II", "III"}


def in_mesh(at: str) -> bool:
    return bool(re.match(r"D\d{6}", at))


def sentences(text: str) -> list[str]:
    return re.split(r"(?<=[.])\s+(?=[A-Z])", " ".join(text.split()))


def from_nci(http: httpx.Client, slug: str) -> tuple[str, str, str]:
    found = http.get(NCI + slug).raise_for_status().json()
    return found["termName"], found["definition"]["text"], f"https://www.cancer.gov/publications/dictionaries/cancer-terms/def/{slug}"


def from_mesh(notes: dict[str, str], ui: str, name: str) -> tuple[str, str, str]:
    note = re.sub(r"[A-Z][A-Z-]{2,}", lambda m: m[0] if m[0] in CAPITALS else m[0].lower(), notes[ui])
    return name, note, f"https://meshb.nlm.nih.gov/record/ui?ui={ui}"


def mesh_notes(http: httpx.Client, uis: list[str]) -> dict[str, str]:
    asked = {"db": "mesh", "retmode": "json"}
    ids = http.get(MESH + "esearch.fcgi", params={**asked, "retmax": 200, "term": " OR ".join(f"{ui}[MHUI]" for ui in uis)}).raise_for_status().json()["esearchresult"]["idlist"]
    found = http.get(MESH + "esummary.fcgi", params={**asked, "id": ",".join(ids)}).raise_for_status().json()["result"]
    return {r["ds_meshui"]: r["ds_scopenote"] for r in (found[i] for i in found["uids"])}


if __name__ == "__main__":
    rows = [[part.strip() for part in line.rsplit(" | ", 2)] for line in WORDS.strip().splitlines()]
    with httpx.Client(timeout=40) as http, ThreadPoolExecutor(4) as workers:
        notes = mesh_notes(http, [at.split()[0] for _, at, _ in rows if in_mesh(at)])
        found = list(workers.map(lambda row: from_mesh(notes, *row[1].split(" ", 1)) if in_mesh(row[1]) else from_nci(http, row[1]), rows))
    out = []
    for (pattern, at, keep), (word, text, url) in zip(rows, found):
        said = sentences(text)
        out.append({"word": word, "finds": pattern, "says": " ".join(said[int(n) - 1] for n in keep.split()), "from": "MeSH" if in_mesh(at) else "NCI", "url": url})
        print(f"{pattern[:34]:35} {word}: {out[-1]['says']}")
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")

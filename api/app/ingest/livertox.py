"""LiverTox herb records, from NCBI's official book archive.

Each file states: "The text of LiverTox is not copyright protected and its general use is encouraged."
"""
import tarfile

import httpx

from .. import config

ARCHIVE = "https://ftp.ncbi.nlm.nih.gov/pub/litarch/29/31/livertox_NBK547852.tar.gz"
RECORDS = {
    "Ashwagandha": "ashwagandha", "Turmeric": "turmeric", "AloeVera": "aloe-vera", "Centella": "mandukaparni", "Bacopa": "brahmi",
    "Tinospora": "giloy", "Licorice": "mulethi", "MargosaOil": "neem", "Ginger": "ginger", "Fenugreek": "methi",
}


def download() -> dict[str, bytes]:
    folder = config.CACHE / "livertox"
    folder.mkdir(parents=True, exist_ok=True)
    if not all((folder / f"{r}.xml").exists() for r in RECORDS):
        archive = folder / "livertox.tar.gz"
        if not archive.exists():
            with httpx.stream("GET", ARCHIVE, timeout=300) as reply, archive.open("wb") as out:
                for part in reply.raise_for_status().iter_bytes():
                    out.write(part)
        with tarfile.open(archive) as tar:
            for r in RECORDS:
                # Read the one file asked for instead of unpacking, so no path inside the archive is trusted.
                (folder / f"{r}.xml").write_bytes(tar.extractfile(f"livertox_NBK547852/{r}.nxml").read())  # type: ignore[union-attr]
    return {r: (folder / f"{r}.xml").read_bytes() for r in RECORDS}

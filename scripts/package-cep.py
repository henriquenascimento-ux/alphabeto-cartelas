"""Build the signed CEP downloads from the extension source directories.

Set ZXPSIGN_CMD to Adobe's ZXPSignCmd executable. The temporary signing key
is generated for this release and is never added to the Site archive.
"""

import os
import secrets
import subprocess
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOWNLOADS = ROOT / "public" / "downloads"
SIGNER = os.environ.get("ZXPSIGN_CMD")
EXTENSIONS = (
    ("alpha-ficha", "alphabeto-fichas-illustrator", "ALPHABETO-Fichas", "1.2.1"),
    ("alpha-photoshop", "alphabeto-identificador-photoshop", "ALPHABETO-Identificador", "1.1.0"),
)


def run(*arguments: str, cwd: str) -> None:
    result = subprocess.run(arguments, cwd=cwd, capture_output=True, text=True, check=False)
    if result.returncode:
        raise RuntimeError(result.stderr.strip() or result.stdout.strip() or "Falha ao assinar pacote CEP.")
    if result.stdout.strip():
        print(result.stdout.strip())


def main() -> None:
    if not SIGNER or not Path(SIGNER).is_file():
        raise SystemExit("Defina ZXPSIGN_CMD com o caminho para a ferramenta oficial ZXPSignCmd.")
    DOWNLOADS.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="alphabeto-cep-") as temp:
        certificate = str(Path(temp) / "alphabeto-cep.p12")
        password = secrets.token_urlsafe(30)
        run(SIGNER, "-selfSignedCert", "BR", "SP", "Alphabeto", "ALPHABETO CEP", password, certificate, "-validityDays", "3650", cwd=temp)
        for source_name, base_name, archive_root, version in EXTENSIONS:
            if len(os.sys.argv) > 1 and source_name not in os.sys.argv[1:]:
                continue
            source = ROOT / "extension" / source_name
            zxp = DOWNLOADS / f"{base_name}-{version}.zxp"
            bundle = DOWNLOADS / f"{base_name}-{version}.zip"
            run(SIGNER, "-sign", str(source), str(zxp), certificate, password, cwd=temp)
            run(SIGNER, "-verify", str(zxp), "-skipOnlineRevocationChecks", cwd=temp)
            with zipfile.ZipFile(bundle, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
                for file in sorted(source.rglob("*")):
                    if file.is_file():
                        archive.write(file, f"{archive_root}/{file.relative_to(source).as_posix()}")
                archive.write(zxp, f"{archive_root}.zxp")
            print(f"Criado: {zxp.name} e {bundle.name}")


if __name__ == "__main__":
    main()

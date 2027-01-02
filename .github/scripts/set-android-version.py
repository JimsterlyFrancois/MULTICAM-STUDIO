import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
VERSION = str(json.loads((ROOT / "package.json").read_text(encoding="utf-8")).get("version", "")).strip()
match = re.fullmatch(r"(\\d+)\\.(\\d+)\\.(\\d+)", VERSION)
if not match:
    raise SystemExit("Version package.json invalide : utilisez MAJEUR.MINEUR.CORRECTIF.")

major, minor, patch = map(int, match.groups())
version_code = major * 1_000_000 + minor * 1_000 + patch
if version_code <= 0 or version_code > 2_100_000_000:
    raise SystemExit("VersionCode Android hors limites.")

gradle = ROOT / "android" / "app" / "build.gradle"
kts = ROOT / "android" / "app" / "build.gradle.kts"
target = gradle if gradle.exists() else kts if kts.exists() else None
if target is None:
    raise SystemExit("Fichier Gradle Android introuvable.")

content = target.read_text(encoding="utf-8")
if target.suffix == ".kts":
    content, code_count = re.subn(r"(?m)^\\s*versionCode\\s*=\\s*\\d+\\s*$", f"        versionCode = {version_code}", content, count=1)
    content, name_count = re.subn(r'(?m)^\\s*versionName\\s*=\\s*"[^"]*"\\s*$', f'        versionName = "{VERSION}"', content, count=1)
else:
    content, code_count = re.subn(r"(?m)^\\s*versionCode\\s+\\d+\\s*$", f"        versionCode {version_code}", content, count=1)
    content, name_count = re.subn(r'(?m)^\\s*versionName\\s+"[^"]*"\\s*$', f'        versionName "{VERSION}"', content, count=1)

if code_count != 1 or name_count != 1:
    raise SystemExit("Impossible de régler de façon sûre versionCode/versionName dans Gradle.")

target.write_text(content, encoding="utf-8")
print(f"Version Android configurée : {VERSION} (versionCode {version_code}).")

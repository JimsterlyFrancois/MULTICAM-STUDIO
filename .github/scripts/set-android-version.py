import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
VERSION = str(json.loads((ROOT / "package.json").read_text(encoding="utf-8")).get("version", "")).strip()
parts = VERSION.split(".")
if len(parts) != 3 or any(not part.isdigit() for part in parts):
    raise SystemExit("Version package.json invalide : utilisez MAJEUR.MINEUR.CORRECTIF.")

major, minor, patch = map(int, parts)
version_code = major * 1_000_000 + minor * 1_000 + patch
if version_code <= 0 or version_code > 2_100_000_000:
    raise SystemExit("VersionCode Android hors limites.")

gradle = ROOT / "android" / "app" / "build.gradle"
kts = ROOT / "android" / "app" / "build.gradle.kts"
target = gradle if gradle.exists() else kts if kts.exists() else None
if target is None:
    raise SystemExit("Fichier Gradle Android introuvable.")

lines = target.read_text(encoding="utf-8").splitlines()
code_updates = 0
name_updates = 0
for index, line in enumerate(lines):
    stripped = line.strip()
    indent = line[:len(line) - len(line.lstrip())]
    if stripped.startswith("versionCode"):
        if "=" in stripped:
            lines[index] = f"{indent}versionCode = {version_code}"
        else:
            lines[index] = f"{indent}versionCode {version_code}"
        code_updates += 1
    elif stripped.startswith("versionName"):
        if "=" in stripped:
            lines[index] = f'{indent}versionName = "{VERSION}"'
        else:
            lines[index] = f'{indent}versionName "{VERSION}"'
        name_updates += 1

if code_updates != 1 or name_updates != 1:
    raise SystemExit("Impossible de régler de façon sûre versionCode/versionName dans Gradle.")

target.write_text("\n".join(lines) + "\n", encoding="utf-8")
print(f"Version Android configurée : {VERSION} (versionCode {version_code}).")

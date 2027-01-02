from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
gradle = ROOT / "android" / "app" / "build.gradle"
if not gradle.is_file():
    raise SystemExit("Le projet Android Groovy est introuvable.")

lines = gradle.read_text(encoding="utf-8").splitlines()
android_index = next((i for i, line in enumerate(lines) if line.strip() == "android {"), None)
build_types_index = next((i for i, line in enumerate(lines) if line.strip().startswith("buildTypes {")), None)
if android_index is None or build_types_index is None:
    raise SystemExit("Blocs android/buildTypes introuvables dans build.gradle.")

if not any("signingConfigs" in line for line in lines):
    signing = [
        "    signingConfigs {",
        "        release {",
        '            storeFile file(System.getenv("ANDROID_KEYSTORE_PATH"))',
        '            storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")',
        '            keyAlias System.getenv("ANDROID_KEY_ALIAS")',
        '            keyPassword System.getenv("ANDROID_KEY_PASSWORD")',
        "        }",
        "    }",
    ]
    lines[android_index + 1:android_index + 1] = signing
    build_types_index += len(signing)

release_index = next(
    (i for i in range(build_types_index + 1, len(lines)) if lines[i].strip() == "release {"),
    None,
)
if release_index is None:
    raise SystemExit("Bloc buildTypes.release introuvable.")

if not any("signingConfig" in line for line in lines[release_index + 1:min(release_index + 12, len(lines))]):
    lines.insert(release_index + 1, "            signingConfig signingConfigs.release")

gradle.write_text("\n".join(lines) + "\n", encoding="utf-8")
print("Signature Android de publication configurée via secrets GitHub.")

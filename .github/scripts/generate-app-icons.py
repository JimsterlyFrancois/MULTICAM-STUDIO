from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
LOGO = ROOT / "public" / "brand" / "multicam-studio-logo.webp"
ICON_DIR = ROOT / "assets" / "icons"
ANDROID_RES = ROOT / "android" / "app" / "src" / "main" / "res"

if not LOGO.is_file():
    raise SystemExit(f"Logo introuvable : {LOGO}")

logo = Image.open(LOGO).convert("RGBA")
logo.thumbnail((512, 512), Image.Resampling.LANCZOS)
square = Image.new("RGBA", (512, 512), (11, 19, 31, 255))
square.alpha_composite(logo, ((512 - logo.width) // 2, (512 - logo.height) // 2))

ICON_DIR.mkdir(parents=True, exist_ok=True)
ico = ICON_DIR / "multicam-studio.ico"
square.save(ico, format="ICO", sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)])
print(f"Icône Windows créée : {ico}")

if not ANDROID_RES.is_dir():
    print("Projet Android absent : seules les icônes Windows ont été générées.")
    raise SystemExit(0)

densities = {
    "mipmap-mdpi": 48,
    "mipmap-hdpi": 72,
    "mipmap-xhdpi": 96,
    "mipmap-xxhdpi": 144,
    "mipmap-xxxhdpi": 192,
}
for folder, size in densities.items():
    target_dir = ANDROID_RES / folder
    target_dir.mkdir(parents=True, exist_ok=True)
    resized = square.resize((size, size), Image.Resampling.LANCZOS)
    resized.save(target_dir / "ic_launcher.png", optimize=True)
    resized.save(target_dir / "ic_launcher_round.png", optimize=True)

    foreground = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    safe_size = int(size * 0.72)
    safe_logo = square.resize((safe_size, safe_size), Image.Resampling.LANCZOS)
    foreground.alpha_composite(safe_logo, ((size-safe_size)//2, (size-safe_size)//2))
    foreground.save(target_dir / "ic_launcher_foreground.png", optimize=True)

adaptive = ANDROID_RES / "mipmap-anydpi-v26"
adaptive.mkdir(parents=True, exist_ok=True)
(adaptive / "ic_launcher.xml").write_text(
    '<?xml version="1.0" encoding="utf-8"?>\n'
    '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
    '  <background android:drawable="@color/multicam_launcher_background"/>\n'
    '  <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n'
    '</adaptive-icon>\n',
    encoding="utf-8",
)
(adaptive / "ic_launcher_round.xml").write_text(
    '<?xml version="1.0" encoding="utf-8"?>\n'
    '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
    '  <background android:drawable="@color/multicam_launcher_background"/>\n'
    '  <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n'
    '</adaptive-icon>\n',
    encoding="utf-8",
)
values = ANDROID_RES / "values"
values.mkdir(parents=True, exist_ok=True)
(values / "multicam_launcher_background.xml").write_text(
    '<?xml version="1.0" encoding="utf-8"?>\n'
    '<resources>\n'
    '  <color name="multicam_launcher_background">#0B131F</color>\n'
    '</resources>\n',
    encoding="utf-8",
)
print("Icônes Android générées pour les cinq densités et les lanceurs adaptatifs.")

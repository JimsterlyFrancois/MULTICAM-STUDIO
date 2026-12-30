from pathlib import Path
import xml.etree.ElementTree as ET

manifest = Path("android/app/src/main/AndroidManifest.xml")
if not manifest.exists():
    raise SystemExit("AndroidManifest.xml introuvable après la génération Capacitor.")

ET.register_namespace("android", "http://schemas.android.com/apk/res/android")
tree = ET.parse(manifest)
root = tree.getroot()
android = "{http://schemas.android.com/apk/res/android}"
required = [
    "android.permission.INTERNET",
    "android.permission.ACCESS_NETWORK_STATE",
    "android.permission.CAMERA",
    "android.permission.RECORD_AUDIO",
    "android.permission.MODIFY_AUDIO_SETTINGS",
]
existing = {node.get(android + "name") for node in root.findall("uses-permission")}
for permission in required:
    if permission not in existing:
        node = ET.Element("uses-permission")
        node.set(android + "name", permission)
        root.insert(0, node)
tree.write(manifest, encoding="utf-8", xml_declaration=True)
print("Permissions Android réseau, caméra et microphone vérifiées.")

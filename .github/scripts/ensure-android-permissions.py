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

application = root.find("application")
if application is None:
    raise SystemExit("Élément application absent du manifeste Android.")

# HTTP is used only to contact a private IPv4 address on the user's local Wi-Fi.
# The app validates the entered host against RFC1918 ranges before making requests.
application.set(android + "usesCleartextTraffic", "true")

tree.write(manifest, encoding="utf-8", xml_declaration=True)
print("Permissions Android réseau, caméra et microphone vérifiées.")

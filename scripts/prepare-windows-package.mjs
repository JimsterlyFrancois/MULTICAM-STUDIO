import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const clientDir = path.join(root, "dist", "client");
const electronMain = path.join(root, "electron", "main.cjs");
const electronPreload = path.join(root, "electron", "preload.cjs");
const iconSource = path.join(root, "assets", "icons", "multicam-studio.ico");
const packageDir = path.join(root, "desktop-package");
const clientEntry = path.join(clientDir, "index.html");

if (!existsSync(clientEntry)) {
  throw new Error("Build client introuvable : dist/client/index.html. Lancez npm run build avant la préparation Windows.");
}
if (!existsSync(electronMain)) {
  throw new Error("Point d’entrée Electron introuvable : electron/main.cjs.");
}
if (!existsSync(electronPreload)) {
  throw new Error("Pont sécurisé Electron introuvable : electron/preload.cjs.");
}
if (!existsSync(iconSource)) {
  throw new Error("Icône Windows absente : générez assets/icons/multicam-studio.ico avant le paquetage.");
}

rmSync(packageDir, { recursive: true, force: true });
mkdirSync(path.join(packageDir, "dist"), { recursive: true });

cpSync(electronMain, path.join(packageDir, "main.cjs"));
cpSync(electronPreload, path.join(packageDir, "preload.cjs"));
cpSync(iconSource, path.join(packageDir, "icon.ico"));
cpSync(clientDir, path.join(packageDir, "dist", "client"), { recursive: true });

const sourceManifest = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
const manifest = {
  name: "multicam-studio-windows",
  productName: "MULTICAM STUDIO",
  version: sourceManifest.version,
  private: true,
  main: "main.cjs"
};

writeFileSync(
  path.join(packageDir, "package.json"),
  JSON.stringify(manifest, null, 2) + "\n",
  "utf8"
);

if (!existsSync(path.join(packageDir, "dist", "client", "index.html"))) {
  throw new Error("Le paquet Windows préparé ne contient pas dist/client/index.html.");
}
if (!existsSync(path.join(packageDir, "icon.ico"))) {
  throw new Error("Le paquet Windows préparé ne contient pas son icône.");
}

console.log(`Paquet Windows autonome préparé : MULTICAM STUDIO ${sourceManifest.version}, moteur Electron + interface compilée + mise à jour sécurisée.`);

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const clientDir = path.join(root, "dist", "client");
const electronMain = path.join(root, "electron", "main.cjs");
const iconSource = path.join(root, "assets", "icons", "multicam-studio.ico");
const packageDir = path.join(root, "desktop-package");
const clientEntry = path.join(clientDir, "index.html");

if (!existsSync(clientEntry)) {
  throw new Error("Build client introuvable : dist/client/index.html. Lancez npm run build avant la préparation Windows.");
}
if (!existsSync(electronMain)) {
  throw new Error("Point d’entrée Electron introuvable : electron/main.cjs.");
}
if (!existsSync(iconSource)) {
  throw new Error("Icône Windows absente : générez assets/icons/multicam-studio.ico avant le paquetage.");
}

rmSync(packageDir, { recursive: true, force: true });
mkdirSync(path.join(packageDir, "dist"), { recursive: true });

cpSync(electronMain, path.join(packageDir, "main.cjs"));
cpSync(iconSource, path.join(packageDir, "icon.ico"));
cpSync(clientDir, path.join(packageDir, "dist", "client"), { recursive: true });

const manifest = {
  name: "multicam-studio-windows",
  productName: "MULTICAM STUDIO",
  version: "0.0.0",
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

console.log("Paquet Windows autonome préparé : moteur Electron + interface compilée.");

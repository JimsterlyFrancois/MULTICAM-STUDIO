import { spawnSync } from "node:child_process";

const isWindows = process.platform === "win32";
const command = isWindows ? "npm.cmd" : "npm";

const result = spawnSync(command, ["run", "build"], {
  env: { ...process.env, BUILD_ANDROID: "1" },
  stdio: "inherit",
  shell: isWindows
});

if (result.error) {
  console.error("Impossible de lancer le build statique hors ligne :", result.error.message);
  process.exitCode = 1;
} else {
  process.exitCode = result.status ?? 1;
}

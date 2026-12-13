// Emberwater hand-in: copy game/ and screenshots/ from this repository to
// the output directory and write dossier.json with the kit's buildDossier,
// exactly as the gate will rebuild it. Runs the same from any directory:
// paths resolve from this file (or MAKEFUN_BOT_DIR), never from the cwd.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoDir = process.env.MAKEFUN_BOT_DIR ?? dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

mkdirSync(outputDir, { recursive: true });

// Clear the output's contents but never the mountpoint itself, so a second
// run in the same container writes the same bytes as the first.
for (const entry of readdirSync(outputDir)) {
  rmSync(join(outputDir, entry), { recursive: true, force: true });
}

for (const part of ["game", "screenshots"]) {
  const from = join(repoDir, part);
  if (!existsSync(from)) throw new Error(`missing ${part}/ in the repository`);
  cpSync(from, join(outputDir, part), { recursive: true });
}

// Fail here with a plain message rather than at the gate: the game must
// have its page, and the screenshots must number three or four.
if (!existsSync(join(outputDir, "game", "index.html"))) {
  throw new Error("game/index.html is missing from the hand-in");
}
const shotCount = readdirSync(join(outputDir, "screenshots"))
  .filter((name) => /\.(png|jpe?g)$/i.test(name)).length;
if (shotCount < 3 || shotCount > 4) {
  throw new Error(`screenshots/ holds ${shotCount} images; the bounty asks for 3 or 4`);
}

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outputDir, "dossier.json"), dossier);
console.log(`Emberwater handed in: game/, screenshots/ and dossier.json (${dossier.length} bytes)`);

// Copies the current build of Loose Gravel into public/loose-gravel: npm run game [path to the game]
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const source = path.resolve(process.argv[2] ?? "../car-game");
const target = path.join("public", "loose-gravel");

const html = await readFile(path.join(source, "index.html"), "utf8");
const scripts = [...html.matchAll(/<script src="(js\/[^"]+)"/g)].map((match) => match[1]);

if (!scripts.includes("js/game.js")) {
    throw new Error(`${source} does not look like the game`);
}

// The licences go along with what they cover.
const licence = (file) => readFile(path.join(source, file), "utf8");
const credits = `LOOSE GRAVEL: CREDITS

Bend, Pikes Peak and 2026 circuit map data (c) OpenStreetMap contributors, https://www.openstreetmap.org/copyright
Available under the Open Database License, https://opendatacommons.org/licenses/odbl/1-0/
js/bend-data.js, js/pikes-data.js and js/gp-data.js are derived databases under the same licence.

Elevation: Terrain Tiles, https://registry.opendata.aws/terrain-tiles/ (USGS 3DEP, SRTM, GSI and others)

The co-driver and driver voices are AI-generated.

----------------------------------------------------------------------
Engine sound: firing-order, https://github.com/Meenic/firing-order

${await licence("sound/LICENSE-firing-order.txt")}
----------------------------------------------------------------------
Circuit lines: f1-circuits, https://github.com/bacinger/f1-circuits

${await licence("map-data/LICENSE-f1-circuits.txt")}
----------------------------------------------------------------------
Stars and constellation figures: d3-celestial, https://github.com/ofrohn/d3-celestial
Star positions: ESA Hipparcos catalogue

${await licence("map-data/LICENSE-d3-celestial.txt")}`;

await rm(target, { recursive: true, force: true });
await mkdir(target, { recursive: true });
await writeFile(path.join(target, "index.html"), html);
await writeFile(path.join(target, "credits.txt"), credits);
await Promise.all(scripts.map((file) => cp(path.join(source, file), path.join(target, file))));

console.log(`Copied ${scripts.length} scripts from ${source}`);

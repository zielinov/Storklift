// Kopiuje gotową aplikację (index.html z katalogu głównego, zbudowany przez tools/build.py) do native/www.
// W aplikacji na Androida nie ma service workera: pliki są w samej aplikacji, więc działa bez internetu.
import { cpSync, mkdirSync, rmSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const www = join(here, "www");
rmSync(www, { recursive: true, force: true });
mkdirSync(www, { recursive: true });
const files = readdirSync(root).filter((f) => f === "index.html" || /\.webmanifest$/.test(f) || /^(icon-.*|apple-touch-icon)\.png$/.test(f));
for (const f of files) cpSync(join(root, f), join(www, f));
console.log("www:", files.join(", "));

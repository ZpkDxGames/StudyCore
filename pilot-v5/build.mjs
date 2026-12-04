import { readFileSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
const source = readFileSync(new URL("./app.ts", import.meta.url), "utf8");
writeFileSync(new URL("./app.js", import.meta.url), stripTypeScriptTypes(source, {mode:"transform"}));

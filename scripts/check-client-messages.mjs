// Fails when a Client Component ("use client") uses a translation namespace
// that the locale layout does not send to the browser (CLIENT_NAMESPACES).
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const layout = readFileSync("src/app/[locale]/layout.tsx", "utf8");
const listed = new Set(
  [...(layout.match(/CLIENT_NAMESPACES = \[([\s\S]*?)\]/)?.[1] ?? "").matchAll(/"([^"]+)"/g)].map(
    (m) => m[1],
  ),
);

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else if (/\.tsx?$/.test(name)) yield path;
  }
}

const missing = [];
for (const file of files("src")) {
  const code = readFileSync(file, "utf8");
  if (!/^["']use client["']/m.test(code)) continue;
  for (const [, ns] of code.matchAll(/useTranslations\(\s*["'`]([^"'`]+)["'`]\s*\)/g)) {
    const top = ns.split(".")[0];
    if (!listed.has(top)) missing.push(`${file}: ${ns}`);
  }
  if (/useTranslations\(\s*\)/.test(code))
    missing.push(`${file}: useTranslations() without namespace`);
}

if (missing.length) {
  console.error(
    "Client components use namespaces missing from CLIENT_NAMESPACES:\n" + missing.join("\n"),
  );
  process.exit(1);
}
console.log(`client messages ok (${listed.size} namespaces)`);

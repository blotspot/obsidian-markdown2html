import { readFileSync, writeFileSync } from "node:fs";

const targetVersion = process.env.npm_package_version;

// Rewrite a JSON file only when the value changes, keeping its indentation and final newline.
function update(file, change) {
  const raw = readFileSync(file, "utf8");
  const data = JSON.parse(raw);
  change(data);
  const indent = raw.match(/^[ \t]+(?=")/m)?.[0] ?? "\t";
  const out = JSON.stringify(data, null, indent) + (raw.endsWith("\n") ? "\n" : "");
  if (out !== raw) writeFileSync(file, out);
}

let minAppVersion;
update("manifest.json", manifest => {
  ({ minAppVersion } = manifest);
  manifest.version = targetVersion;
});
update("versions.json", versions => {
  versions[targetVersion] = minAppVersion;
});

#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const PKG_DIRS = [
  "packages/app-core",
  "packages/app-mobile-kit",
  "packages/expo-release-plugin",
];

const tagArg = process.argv[2];
const versions = PKG_DIRS.map((dir) => {
  const pkg = JSON.parse(fs.readFileSync(path.resolve(dir, "package.json"), "utf8"));
  return { name: pkg.name, version: pkg.version, dir };
});

const uniqueVersions = new Set(versions.map((v) => v.version));
if (uniqueVersions.size !== 1) {
  console.error("Package versions must stay synchronized across app-foundation:", versions);
  process.exit(1);
}

const version = versions[0].version;
if (tagArg) {
  const expected = tagArg.replace(/^v/, "");
  if (version !== expected) {
    console.error(`Tag ${tagArg} does not match package versions (${version}).`);
    process.exit(1);
  }
}

console.log(`Version check passed: all ${versions.length} packages at ${version}.`);

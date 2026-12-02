#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const PACKAGES = [
  { dir: "packages/app-core", name: "@seorilabs/app-core" },
  { dir: "packages/app-mobile-kit", name: "@seorilabs/app-mobile-kit" },
  { dir: "packages/expo-release-plugin", name: "@seorilabs/expo-release-plugin" },
];

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "seori-app-foundation-pack-"));

try {
  const tarballs = {};

  for (const pkg of PACKAGES) {
    const out = execFileSync(
      "pnpm",
      ["pack", "--pack-destination", tmpDir],
      { cwd: path.resolve(pkg.dir), encoding: "utf8" },
    ).trim();
    const lines = out.split(/\r?\n/).filter(Boolean);
    const tgzPath = lines[lines.length - 1];
    if (!fs.existsSync(tgzPath)) {
      throw new Error(`Packed tarball missing for ${pkg.name}: ${tgzPath}`);
    }
    tarballs[pkg.name] = tgzPath;

    // Verify no workspace:* protocol leaks into packed package.json
    const packedPkgJson = execFileSync("tar", ["-xOf", tgzPath, "package/package.json"], {
      encoding: "utf8",
    });
    if (packedPkgJson.includes("workspace:")) {
      throw new Error(`Packed package.json for ${pkg.name} still contains workspace: protocol`);
    }
  }

  // Import smoke test for pure ESM (@seorilabs/app-core) and CJS (@seorilabs/expo-release-plugin)
  const coreExtract = path.join(tmpDir, "core-smoke");
  fs.mkdirSync(coreExtract);
  execFileSync("tar", ["-xzf", tarballs["@seorilabs/app-core"], "-C", coreExtract]);
  execFileSync(
    "node",
    [
      "--input-type=module",
      "-e",
      `import(${JSON.stringify(path.join(coreExtract, "package/dist/index.js"))}).then((m) => {
        if (!m.AdFrequencyGuard || m.SUPPORTED_LOCALES.length !== 15) process.exit(1);
      })`,
    ],
    { stdio: "inherit" },
  );

  const pluginExtract = path.join(tmpDir, "plugin-smoke");
  fs.mkdirSync(pluginExtract);
  execFileSync("tar", ["-xzf", tarballs["@seorilabs/expo-release-plugin"], "-C", pluginExtract]);
  execFileSync(
    "node",
    [
      "-e",
      `const p = require(${JSON.stringify(path.join(pluginExtract, "package/dist/index.js"))});
      if (!p.SEORI_RELEASE_DEFAULTS || typeof p.createSeoriExpoPlugins !== 'function') process.exit(1);`,
    ],
    {
      stdio: "inherit",
      env: { ...process.env, NODE_PATH: path.resolve("node_modules") },
    },
  );

  console.log("Pack & import smoke passed for all 3 packages.");
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

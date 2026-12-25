// SPDX-License-Identifier: MPL-2.0
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { readBunDependencies } from "./bun-dependencies.mjs";

const inventory = readBunDependencies(
  fileURLToPath(new URL("../", import.meta.url)),
);
writeFileSync(
  new URL(
    "../docs/dependency-reviews/frontend-toolchain-lock-inventory.json",
    import.meta.url,
  ),
  JSON.stringify(inventory, null, 2) + "\n",
);
process.stdout.write(`${JSON.stringify(inventory.summary)}\n`);

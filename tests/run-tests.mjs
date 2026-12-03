import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";

// Bun module mocks are process-global. Isolate suites so native/auth mocks cannot leak.
for (const file of readdirSync(new URL(".", import.meta.url)).filter((name) => /\.test\.tsx?$/.test(name))) {
  const result = spawnSync("bun", ["test", `./tests/${file}`], { stdio: "inherit", shell: false });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

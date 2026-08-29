import { cp, mkdir, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";

const projectRoot = resolve(import.meta.dirname, "..");
const frontend = resolve(projectRoot, "frontend");
const cloudEnv = {
  ...process.env,
  CF_PAGES: "1",
  NEXT_PUBLIC_GENLAYER_RPC_URL: "/api/genlayer",
};
const build = spawnSync("npm.cmd", ["run", "build"], {
  cwd: frontend,
  stdio: "inherit",
  shell: process.platform === "win32",
  env: cloudEnv,
});
if (build.status !== 0) process.exit(build.status ?? 1);

await rm(resolve(projectRoot, "dist"), { recursive: true, force: true });
await mkdir(resolve(projectRoot, "dist"), { recursive: true });
await cp(resolve(frontend, "out"), resolve(projectRoot, "dist"), { recursive: true });

const localEnv = { ...process.env };
delete localEnv.CF_PAGES;
delete localEnv.NEXT_PUBLIC_GENLAYER_RPC_URL;
const restore = spawnSync("npm.cmd", ["run", "build"], {
  cwd: frontend,
  stdio: "inherit",
  shell: process.platform === "win32",
  env: localEnv,
});
if (restore.status !== 0) process.exit(restore.status ?? 1);
console.log("FairPrice Cloudflare Pages release is ready in dist/.");

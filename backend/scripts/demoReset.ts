import * as fs from "fs";
import * as path from "path";
import { execSync } from "child_process";
import { getUploadRoot } from "../src/infrastructure/external/LocalStorageService.js";
import { generateDemoAssets } from "./generateDemoAssets.js";

async function cleanUserUploads(uploadRoot: string): Promise<void> {
  const userDir = path.join(uploadRoot, "user");
  await fs.promises.rm(userDir, { recursive: true, force: true });
  await fs.promises.mkdir(userDir, { recursive: true });
  console.log(`Cleaned user uploads at ${userDir}`);
}

async function main(): Promise<void> {
  const uploadRoot = getUploadRoot();
  await cleanUserUploads(uploadRoot);
  await generateDemoAssets({ reset: true, uploadRoot });

  console.log("Running prisma migrate deploy...");
  execSync("npx prisma migrate deploy", { stdio: "inherit" });

  console.log("Running demo seed --reset...");
  execSync("npx tsx prisma/seed.ts --reset", { stdio: "inherit" });

  console.log("Demo reset completed successfully.");
}

main().catch((err) => {
  console.error("Demo reset failed:", err);
  process.exit(1);
});

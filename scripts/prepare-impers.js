import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.env.IMPER_CACHE_DIR = path.join(projectRoot, "node_modules", ".cache", "impers");

const { isUsingImpersonate, resolveLibcurlPath } = await import("impers");
const libraryPath = await resolveLibcurlPath();
if (!await isUsingImpersonate()) {
  throw new Error(`curl-impersonate was not installed; impers resolved standard libcurl at ${libraryPath}`);
}

console.log(`curl-impersonate ready: ${libraryPath}`);

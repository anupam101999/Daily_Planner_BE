import path from "node:path";

process.env.IMPER_CACHE_DIR = path.resolve(process.cwd(), ".cache", "impers");

const { isUsingImpersonate, resolveLibcurlPath } = await import("impers");
const libraryPath = await resolveLibcurlPath();
if (!await isUsingImpersonate()) {
  throw new Error(`curl-impersonate was not installed; impers resolved standard libcurl at ${libraryPath}`);
}

console.log(`curl-impersonate ready: ${libraryPath}`);

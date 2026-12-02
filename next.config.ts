import type { NextConfig } from "next";
import { fileURLToPath } from "node:url";

const nextConfig: NextConfig = {
  // Pin the workspace root to this folder so a stray lockfile higher up is never picked up.
  turbopack: { root: fileURLToPath(new URL(".", import.meta.url)) },
  // exceljs and the Anthropic SDK run only in route handlers; keep them out of the bundle.
  serverExternalPackages: ["exceljs", "@anthropic-ai/sdk"],
};

export default nextConfig;

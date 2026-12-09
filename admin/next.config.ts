import type { NextConfig } from "next";
import { fileURLToPath } from "node:url";

// Static export served by GitHub Pages at https://www.ladybosscleaners.com/admin/
// (the website workflow copies out/ into public/admin/). No server is involved.
const nextConfig: NextConfig = {
  output: "export",
  basePath: "/admin",
  images: { unoptimized: true },
  trailingSlash: true,
  turbopack: { root: fileURLToPath(new URL(".", import.meta.url)) },
};

export default nextConfig;

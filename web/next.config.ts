import type { NextConfig } from "next";

/**
 * Next.js configuration for the AI Interview Bot project.
 * Explicitly set the Turbopack root to avoid lock‑file ambiguity and
 * allow development connections from the LAN IP.
 */
const nextConfig: NextConfig = {
  // Set the workspace root directory (this config file's folder)
  turbopack: { root: __dirname },

  // Allow access to the dev server from the local network IP shown in the log.
  allowedDevOrigins: ["192.168.0.101"],

  // You can add other Next.js options here if needed.
};

export default nextConfig;

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Tailwind CSS v4 runs as a Turbopack loader.
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  // The try-on API reads the mannequin and product photos from /public on the server.
  outputFileTracingIncludes: {
    "/api/try-on": ["./public/mannequin.png", "./public/products/**/*", "./public/cutouts/**/*"],
  },
  images: {
    formats: ["image/avif", "image/webp"],
  },
};

export default nextConfig;

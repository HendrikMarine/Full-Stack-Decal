/** @type {import('next').NextConfig} */
const nextConfig = {
  // Pages fetch per-user data at request time, so prerender caching is off.
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

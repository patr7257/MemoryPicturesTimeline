import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Standalone output so the Docker image runs `node server.js` without a
  // full node_modules install (Dokploy deploy, see Dockerfile).
  output: "standalone",
  typedRoutes: true,
  reactCompiler: true,
  // The dev badge sits on the first tab of the phone's bottom bar.
  devIndicators: false,
  // No next/image optimization: thumbnails are pre-generated fixed-size WebP
  // at upload time (sharp) and streamed through the authenticated
  // /api/img/[id]/[size] proxy, so runtime optimization has nothing to add.
  images: { unoptimized: true },
  // Standalone tracing misses sharp's libvips .so under pnpm (it only kept the
  // one belonging to Next's own sharp), so finalize died with ERR_DLOPEN_FAILED
  // in the Linux image. Force-include every libvips build for the API routes.
  outputFileTracingIncludes: {
    "/api/**": ["./node_modules/.pnpm/@img+sharp-libvips-linux-x64@*/node_modules/@img/sharp-libvips-linux-x64/**/*"],
  },
  // The old address and www send every page to the same page on the new one.
  // Left alone on purpose: /api (the scheduled push, links in old mails), the
  // iPhone association file and the push worker of old installs. Temporary (307)
  // so no browser remembers it for good; make it permanent once it has settled.
  async redirects() {
    const oldHosts = ["memories.patrickrobel.dk", "www.vacationtimeline.com"].map((host) => ({
      source: "/:path((?!api/|\\.well-known/|sw\\.js$|_next/).*)",
      has: [{ type: "host" as const, value: host }],
      destination: "https://vacationtimeline.com/:path",
      permanent: false,
    }));
    // Where the family's page used to be. The query and the hash come along.
    const oldFamilyPages = [
      { source: "/family/:id", destination: "/settings/my-family/:id", permanent: false },
      ...["/family", "/people", "/members", "/settings/family"].map((source) => ({
        source,
        destination: "/settings/my-family",
        permanent: false,
      })),
    ];
    return [...oldHosts, ...oldFamilyPages];
  },
  // The TV page is plain files in public/cast, served at /cast (the address
  // registered for the Cast receiver).
  async rewrites() {
    return [{ source: "/cast", destination: "/cast/index.html" }];
  },
  async headers() {
    return [
      // Pages and the manifest always revalidate so a Home Screen app never
      // keeps an old build (a prerendered page otherwise gets only s-maxage).
      // /api (the image proxy sets its own caching) and hashed assets excluded.
      {
        source: "/((?!_next/static|_next/image|api/|sw\\.js).*)",
        headers: [
          {
            key: "Cache-Control",
            value: "private, no-cache, no-store, max-age=0, must-revalidate",
          },
        ],
      },
      // The example's photos: public files that hardly ever change. After the rule
      // for pages, because the last rule that matches decides.
      {
        source: "/demo-photos/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=2592000" }],
      },
      // The earth of the flight: a changed picture gets a new name.
      {
        source: "/flight/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      // The push worker is registered by path: never cache it.
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, max-age=0, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
};

export default nextConfig;

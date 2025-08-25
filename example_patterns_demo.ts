#!/usr/bin/env -S deno run --allow-read --allow-write

import Site from "./core/site.ts";
import redirects from "./plugins/redirects.ts";

// Demo site to show URL patterns functionality
const site = new Site();

console.log("🚀 Lume Redirects Plugin - URL Patterns Demo");
console.log("=" + "=".repeat(45));

// Configure redirects plugin with URL patterns
site.use(redirects({
  patterns: {
    // Moving English content to root
    "/en/*": "/*",

    // Updating API version
    "/api/v1/*": "/api/v2/*",

    // Reorganizing blog structure
    "/blog/:year/:month/:slug": "/articles/:year/:month/:slug",

    // User profile restructure
    "/:name/foo": "/:name/bar",

    // Documentation restructure
    "/docs/:version/guide/:section": "/documentation/:version/:section",

    // Legacy path with status code
    "/legacy/*": "/new/* 301",
  }
}));

// Build the site to generate redirect files
await site.build();

console.log("\n📁 Generated redirect files:");
for (const page of site.pages) {
  if (page.src?.path?.startsWith("/_redirects") || page.src?.path?.includes("vercel")) {
    console.log(`   ${page.src.path}${page.src.ext}`);
  }
}

console.log("\n🎯 Example patterns that would be handled:");
console.log("   /en/about -> /about");
console.log("   /api/v1/users -> /api/v2/users");
console.log("   /blog/2023/12/hello-world -> /articles/2023/12/hello-world");
console.log("   /john/foo -> /john/bar");
console.log("   /docs/v1/guide/getting-started -> /documentation/v1/getting-started");
console.log("   /legacy/old-page -> /new/old-page");

console.log("\n✨ URL patterns are now ready for deployment!");
console.log("   Use with hosting services like Netlify, Vercel, etc.");

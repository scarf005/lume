import { assertSiteSnapshot, build, getSite } from "./utils.ts";
import redirects from "../plugins/redirects.ts";

Deno.test("redirects plugin", async (t) => {
  const site = getSite({
    src: "redirects",
  });

  site.use(redirects());

  await build(site);
  await assertSiteSnapshot(t, site);
});

Deno.test("redirects plugin for netlify", async (t) => {
  const site = getSite({
    src: "redirects",
  });

  site.use(redirects({
    output: "netlify",
  }));

  await build(site);
  await assertSiteSnapshot(t, site);
});

Deno.test("redirects plugin for vercel", async (t) => {
  const site = getSite({
    src: "redirects",
  });

  site.use(redirects({
    output: "vercel",
  }));

  await build(site);
  await assertSiteSnapshot(t, site);
});

Deno.test("redirects plugin for json", async (t) => {
  const site = getSite({
    src: "redirects",
  });

  site.use(redirects({
    output: "json",
  }));

  await build(site);
  await assertSiteSnapshot(t, site);
});

Deno.test("redirects plugin with URL patterns", async (t) => {
  const site = getSite({
    src: "redirects",
  });

  site.use(redirects({
    patterns: {
      "/en/*": "/*",
      "/:name/foo": "/:name/bar",
      "/blog/:year/:month/:slug": "/articles/:year/:month/:slug",
      "/api/v1/*": "/api/v2/*",
    }
  }));

  await build(site);
  await assertSiteSnapshot(t, site);
});

Deno.test("redirects plugin with URL patterns for netlify", async (t) => {
  const site = getSite({
    src: "redirects",
  });

  site.use(redirects({
    output: "netlify",
    patterns: {
      "/en/*": "/*",
      "/:name/foo": "/:name/bar",
      "/docs/:version/guide/:section": "/documentation/:version/:section",
    }
  }));

  await build(site);
  await assertSiteSnapshot(t, site);
});

Deno.test("redirects plugin with URL patterns for vercel", async (t) => {
  const site = getSite({
    src: "redirects",
  });

  site.use(redirects({
    output: "vercel",
    patterns: {
      "/en/*": "/*",
      "/:name/foo": "/:name/bar",
      "/user/:id/profile": "/users/:id",
    }
  }));

  await build(site);
  await assertSiteSnapshot(t, site);
});

Deno.test("redirects plugin with mixed redirects and patterns", async (t) => {
  const site = getSite({
    src: "redirects",
  });

  site.use(redirects({
    patterns: {
      "/en/*": "/*",
      "/:name/foo": "/:name/bar",
      "/legacy/*": "/new/*",
    }
  }));

  await build(site);
  await assertSiteSnapshot(t, site);
});

Deno.test("redirects plugin with patterns and status codes", async (t) => {
  const site = getSite({
    src: "redirects",
  });

  site.use(redirects({
    patterns: {
      "/temporary/*": "/new-location/* 302",
      "/permanent/:path": "/moved/:path 301",
      "/gone/:id": "/not-found 410",
    }
  }));

  await build(site);
  await assertSiteSnapshot(t, site);
});

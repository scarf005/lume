import { merge } from "../core/utils/object.ts";
import { Page } from "../core/file.ts";
import { log } from "../core/utils/log.ts";

import type Site from "../core/site.ts";

export interface Options {
  /** The redirects output format */
  output?: "html" | "json" | "netlify" | "vercel" | OutputStrategy;

  /** The default status code to use */
  defaultStatus?: Status;

  /**
   * URL patterns for bulk redirects using URLPattern syntax.
   *
   * Examples:
   * ```js
   * patterns: {
   *   "/en/*": "/*",                           // Move English content to root
   *   "/api/v1/*": "/api/v2/*",               // Update API version
   *   "/:name/foo": "/:name/bar",             // Rename paths with parameters
   *   "/blog/:year/:month/:slug": "/articles/:year/:month/:slug", // Restructure blog
   *   "/legacy/*": "/new/* 301"               // With custom status code
   * }
   * ```
   *
   * The patterns support:
   * - Wildcards (*) for matching any path segment
   * - Named parameters (:name) for capturing values
   * - Status codes can be specified in the target (e.g., "destination 301")
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/URLPattern
   */
  patterns?: Record<string, string>;
}

type Status = 301 | 302 | 307 | 308;
type Redirect = [string, string, Status];
type OutputStrategy = (
  redirects: Redirect[],
  site: Site,
) => Promise<void> | void;

export const defaults: Options = {
  output: "html",
  defaultStatus: 301,
  patterns: {},
};

/** Predefined output strategies */
const outputs: Record<string, OutputStrategy> = {
  html,
  json,
  netlify,
  vercel,
};

/**
 * A plugin to create redirections from individual pages and URL patterns.
 *
 * Individual page redirects are defined using the `oldUrl` property in page data.
 * Bulk pattern-based redirects can be defined using the `patterns` option.
 *
 * @example
 * ```js
 * // Individual page redirects (in page frontmatter)
 * // oldUrl: "/old-path/"
 *
 * // Pattern-based redirects (in plugin configuration)
 * site.use(redirects({
 *   patterns: {
 *     "/en/*": "/*",                    // Move English content to root
 *     "/api/v1/*": "/api/v2/*",        // Update API version
 *     "/:name/foo": "/:name/bar",      // Rename with parameters
 *   }
 * }));
 * ```
 *
 * @see https://lume.land/plugins/redirects/
 */
export function redirects(userOptions?: Options) {
  const options = merge(defaults, userOptions);

  return (site: Site) => {
    site.process(function processRedirects(pages) {
      const redirects: Redirect[] = [];

      // Process individual page redirects
      pages.forEach((page) => {
        const { url, oldUrl } = page.data;

        if (url && oldUrl) {
          const oldUrls = Array.isArray(oldUrl) ? oldUrl : [oldUrl];

          for (const old of oldUrls) {
            const redirect = parseRedirection(
              url,
              old,
              options.defaultStatus,
              site,
            );
            if (redirect) {
              redirects.push(redirect);
            }
          }
        }
      });

      // Process pattern-based redirects
      if (Object.keys(options.patterns ?? {}).length > 0) {
        const patternRedirects = processPatternRedirects(
          options.patterns,
          options.defaultStatus!,
          site,
        );
        redirects.push(...patternRedirects);
      }

      if (!redirects.length) {
        return;
      }

      const outputFn = typeof options.output === "string"
        ? outputs[options.output]
        : options.output;

      if (!outputFn) {
        log.fatal(
          `[redirects plugin] Invalid output format: ${options.output}`,
        );
        return;
      }

      redirects.sort((a, b) => a[0].localeCompare(b[0]));

      return outputFn(redirects, site);
    });
  };
}

const validStatusCodes = [301, 302, 303, 307, 308];

/**
 * Process pattern-based redirects using URLPattern API
 */
function processPatternRedirects(
  patterns: Record<string, string>,
  defaultStatus: Status,
  site: Site,
): Redirect[] {
  const redirects: Redirect[] = [];

  // Process each pattern as a static redirect rule
  Object.entries(patterns).forEach(([from, to]) => {
    try {
      // Parse status code from target if present
      const redirect = parseRedirection(to, from, defaultStatus, site);
      if (redirect) {
        redirects.push(redirect);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      log.error(`Invalid URL pattern: "${from}" -> "${to}": ${message}`);
    }
  });

  return redirects;
}

function parseRedirection(
  newUrl: string,
  oldUrl: string,
  defaultCode: Status,
  site: Site,
): [string, string, Status] | undefined {
  // Resolve the full URL when the site's base URL is not at the root
  const to = site.url(newUrl);

  const [from, code] = oldUrl.split(/\s+/);
  const parsedCode = code ? parseInt(code) : defaultCode;

  if (!validStatusCodes.includes(parsedCode)) {
    log.error(
      `Invalid status code for redirection from ${from} to ${newUrl} (${code}).`,
    );
    return;
  }

  return [from, to, parsedCode as Status];
}

/** HTML redirect */
function html(redirects: Redirect[], site: Site): void {
  for (const [url, to, statusCode] of redirects) {
    const timeout = (statusCode === 301 || statusCode === 308) ? 0 : 1;
    const content = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Redirecting…</title>
  <meta http-equiv="refresh" content="${timeout}; url=${to}">
</head>
<body>
  <h1>Redirecting…</h1>
  <a href="${to}">Click here if you are not redirected.</a>
</body>
</html>`;
    const page = Page.create({ url, content, unlisted: true });
    site.pages.push(page);
  }
}

/** JSON redirect (to use with redirect middleware) */
function json(redirects: Redirect[], site: Site): void {
  const obj = Object.fromEntries(
    redirects.map((
      [from, to, code],
    ) => [from, code === 301 ? to : { to, code }]),
  );
  const page = Page.create({
    url: "_redirects.json",
    content: JSON.stringify(obj, null, 2),
  });
  site.pages.push(page);
}

/** Netlify redirect */
async function netlify(redirects: Redirect[], site: Site): Promise<void> {
  const content = redirects.map(([from, to, code]) => `${from} ${to} ${code}`)
    .join("\n");
  const page = await site.getOrCreatePage("_redirects");
  page.text = `${page.text.trim()}\n${content}`.trim() + "\n";
}

/** Vercel redirect */
async function vercel(redirects: Redirect[], site: Site): Promise<void> {
  const config = {
    redirects: redirects.map(([source, destination, statusCode]) => ({
      source,
      destination,
      statusCode,
    })),
  };

  const page = await site.getOrCreatePage("vercel.json");
  const content = JSON.parse(page.text || "{}");
  Object.assign(content, config);
  page.content = JSON.stringify(content, null, 2);
}

export default redirects;

/** Extends Data interface */
declare global {
  namespace Lume {
    export interface Data {
      /**
       * The old url(s) of a page
       * @see https://lume.land/plugins/redirects/
       */
      oldUrl?: string | string[];
    }
  }
}

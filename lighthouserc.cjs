const path = require("node:path");
const { chromium } = require("playwright");

const siteDirectory = process.env.SITE_DIR;

if (!siteDirectory) {
  throw new Error("SITE_DIR must point to the built website directory");
}

module.exports = {
  ci: {
    collect: {
      staticDistDir: path.resolve(siteDirectory),
      chromePath: chromium.executablePath(),
      url: [
        "http://localhost/",
        "http://localhost/projects/",
        "http://localhost/handshape/"
      ],
      numberOfRuns: 2,
      settings: {
        preset: "desktop",
        chromeFlags: "--headless=new --no-sandbox --disable-dev-shm-usage",
        onlyCategories: ["performance", "accessibility", "best-practices", "seo"]
      }
    },
    assert: {
      assertions: {
        "categories:performance": ["error", { "minScore": 0.8, "aggregationMethod": "optimistic" }],
        "categories:accessibility": ["error", { "minScore": 0.95, "aggregationMethod": "optimistic" }],
        "categories:best-practices": ["error", { "minScore": 0.9, "aggregationMethod": "optimistic" }],
        "categories:seo": ["error", { "minScore": 0.9, "aggregationMethod": "optimistic" }],
        "first-contentful-paint": ["error", { "maxNumericValue": 3000, "aggregationMethod": "optimistic" }],
        "largest-contentful-paint": ["error", { "maxNumericValue": 4000, "aggregationMethod": "optimistic" }],
        "total-blocking-time": ["error", { "maxNumericValue": 400, "aggregationMethod": "optimistic" }],
        "cumulative-layout-shift": ["error", { "maxNumericValue": 0.1, "aggregationMethod": "optimistic" }],
        // The home page intentionally preloads the space scene packs after the initial view is idle.
        "total-byte-weight": ["error", { "maxNumericValue": 3000000, "aggregationMethod": "optimistic" }],
        "resource-summary:script:size": ["error", { "maxNumericValue": 600000, "aggregationMethod": "optimistic" }]
      }
    },
    upload: {
      target: "filesystem",
      outputDir: ".lighthouseci/reports"
    }
  }
};

// src/scripts/generate-sitemap.mjs
import { existsSync, mkdirSync, writeFileSync } from "fs";
import { SitemapStream, streamToPromise } from "sitemap";

// ---------- CONFIG ----------
const SITE_URL = process.env.SITE_URL || "https://cardnd.com";
const USE_CLEAN_CITY_ROUTES = process.env.USE_CLEAN_CITY_ROUTES === "1";
// API base. This script is a plain Node postbuild step: it does NOT load .env* the
// way CRA does, so an unset REACT_APP_BASE_URL must not silently empty the sitemap.
const API_BASE = (
  process.env.SITEMAP_API_BASE ||
  process.env.REACT_APP_BASE_URL ||
  "https://api.cardnd.com"
).replace(/\/+$/, "");

// Endpoints default off the API base — leaving them unset used to drop every
// detail URL from the sitemap without any error (that is how /activities stayed
// invisible after the 2026-08-28 launch).
const CARS_SITEMAP_ENDPOINT =
  process.env.CARS_SITEMAP_ENDPOINT || `${API_BASE}/api/cars/sitemap`;
const ACTIVITIES_SITEMAP_ENDPOINT =
  process.env.ACTIVITIES_SITEMAP_ENDPOINT ||
  `${API_BASE}/api/client/activities/sitemap`;
// Same kill switch as the app (src/core/featureFlags.ts), same inverted default
// since the launch: only the literal "false" removes /activities from the sitemap.
const ACTIVITIES_ENABLED = process.env.REACT_APP_ACTIVITIES_ENABLED !== "false";

const CITIES = [
  { slug: "marrakech", label: "Marrakech" },
  { slug: "casablanca", label: "Casablanca" },
  { slug: "rabat", label: "Rabat" },
  { slug: "tangier", label: "Tangier" },
  { slug: "agadir", label: "Agadir" },
  { slug: "fes", label: "Fes" },
];

const CATEGORY_SLUGS = ["economy", "standard", "luxury", "suv-44"];

const STATIC_PAGES = [
  "/",
  "/contact-us",
  "/pages/faq",
  "/pages/aboutUs",
  ...(ACTIVITIES_ENABLED ? ["/activities"] : []),
];

const LISTING_GRID = "/listings/listing-grid";
const LISTING_DETAILS_BASE = "/listings/listing-details";
// --------------------------------

function cityUrl({ slug, label }) {
  if (USE_CLEAN_CITY_ROUTES) return `/listings/city/${slug}`;
  return `${LISTING_GRID}?city=${encodeURIComponent(label)}`;
}

async function fetchCars() {
  if (!CARS_SITEMAP_ENDPOINT) return [];
  // Node 18+ has global fetch; fallback to node-fetch if needed
  const doFetch =
    typeof fetch === "function"
      ? fetch
      : (...args) => import("node-fetch").then(({ default: f }) => f(...args));

  try {
    const res = await doFetch(CARS_SITEMAP_ENDPOINT, {
      headers: { accept: "application/json" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return (Array.isArray(data) ? data : []).map((car) => ({
      url: `${LISTING_DETAILS_BASE}/${car._id}`,
      changefreq: "weekly",
      priority: 0.8,
      lastmod: new Date(),
    }));
  } catch (e) {
    console.error("Sitemap car fetch failed:", e.message);
    return [];
  }
}

async function fetchActivities() {
  if (!ACTIVITIES_ENABLED) return [];
  if (!ACTIVITIES_SITEMAP_ENDPOINT) return [];
  const doFetch =
    typeof fetch === "function"
      ? fetch
      : (...args) => import("node-fetch").then(({ default: f }) => f(...args));

  try {
    const res = await doFetch(ACTIVITIES_SITEMAP_ENDPOINT, {
      headers: { accept: "application/json" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return (Array.isArray(data) ? data : [])
      .filter((activity) => activity.publicId && activity.slug && activity.citySlug)
      .map((activity) => ({
        url: `/activities/${encodeURIComponent(activity.citySlug)}/${encodeURIComponent(activity.slug)}/${encodeURIComponent(activity.publicId)}`,
        changefreq: "weekly",
        priority: 0.8,
        lastmod: activity.updatedAt ? new Date(activity.updatedAt) : new Date(),
      }));
  } catch (e) {
    console.error("Sitemap activity fetch failed:", e.message);
    return [];
  }
}

async function main() {
  const urls = [];

  // Static pages
  urls.push(
    ...STATIC_PAGES.map((u, i) => ({
      url: u,
      changefreq: i === 0 ? "daily" : "monthly",
      priority: i === 0 ? 1.0 : 0.6,
      lastmod: new Date(),
    }))
  );

  // Listing grid base
  urls.push({
    url: LISTING_GRID,
    changefreq: "daily",
    priority: 0.9,
    lastmod: new Date(),
  });

  // Categories
  urls.push(
    ...CATEGORY_SLUGS.map((slug) => ({
      url: `${LISTING_GRID}/${slug}`,
      changefreq: "daily",
      priority: 0.9,
      lastmod: new Date(),
    }))
  );

  // Cities
  urls.push(
    ...CITIES.map((c) => ({
      url: cityUrl(c),
      changefreq: "daily",
      priority: 0.9,
      lastmod: new Date(),
    }))
  );

  // Car details (optional)
  const carDetailUrls = await fetchCars();
  urls.push(...carDetailUrls);

  // Activity details (optional; set the endpoint in the production build environment)
  const activityDetailUrls = await fetchActivities();
  urls.push(...activityDetailUrls);

  // Build XML correctly: pass the STREAM (not a Promise) to streamToPromise
  const sm = new SitemapStream({ hostname: SITE_URL });
  for (const u of urls) sm.write(u);
  sm.end();

  const xml = await streamToPromise(sm).then((d) => d.toString());

  if (!existsSync("public")) mkdirSync("public");
  writeFileSync("public/sitemap.xml", xml, "utf8");
  console.log(`✅ sitemap.xml written with ${urls.length} URLs`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

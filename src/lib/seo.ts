// SEO de la web: etiquetas para compartir, JSON-LD, sitemap y robots. `site` es `Astro.site`: sin dominio
// conocido es `undefined` y se omite todo lo que exige una URL absoluta.
// Lo importan también scripts de Node (type stripping): solo `import type` y sin alias `@/`.
import type { ResolvedSite } from "../content/site.schema.ts";

const OG_LOCALE: Record<ResolvedSite["language"], string> = { es: "es_AR", en: "en_US", pt: "pt_BR" };

export function buildSeo(data: ResolvedSite, site: URL | undefined) {
  const { name, description, language, contact, social } = data;
  const url = site && new URL("/", site).href;

  const meta: { property?: string; name?: string; content: string }[] = [
    { property: "og:title", content: name },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { property: "og:locale", content: OG_LOCALE[language] },
    { property: "og:site_name", content: name },
    ...(url ? [{ property: "og:url", content: url }] : []),
    { name: "twitter:card", content: "summary" },
  ];

  const sameAs = [social.instagram, social.facebook].filter((link) => link !== undefined);
  // `JSON.stringify` omite los campos `undefined`; `<` escapado para que ningún texto cierre el <script>.
  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name,
    description,
    url,
    telephone: contact.phone,
    email: contact.email,
    address: contact.address,
    sameAs: sameAs.length > 0 ? sameAs : undefined,
  }).replace(/</g, "\\u003c");

  return { meta, canonical: url, jsonLd };
}

const escapeXml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Una sola página. Sin dominio sale sin ninguna URL.
export function sitemapXml(site: URL | undefined): string {
  const entry = site ? `<url><loc>${escapeXml(new URL("/", site).href)}</loc></url>` : "";
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entry}</urlset>\n`;
}

export function robotsTxt(site: URL | undefined): string {
  const sitemap = site ? `Sitemap: ${new URL("/sitemap.xml", site).href}\n` : "";
  return `User-agent: *\nAllow: /\n${sitemap}`;
}

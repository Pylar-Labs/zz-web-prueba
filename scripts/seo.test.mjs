// Tests del SEO (odd/tasks/seo-y-analitica.md, T1): etiquetas para compartir, JSON-LD, sitemap y robots.
// Ejecutar: node --test scripts/seo.test.mjs   (o: npm run test:schema)
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applyDefaults } from "../src/content/site.schema.ts";
import { buildSeo, robotsTxt, sitemapXml } from "../src/lib/seo.ts";

const load = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));
const SITE = new URL("https://ejemplo.com");
const seoOf = (data, site) => buildSeo(applyDefaults(data), site);
const tags = (seo) => Object.fromEntries(seo.meta.map((tag) => [tag.property ?? tag.name, tag.content]));

function full() {
  const data = load("site.min.json");
  data.contact = { whatsapp: "5491112345678", email: "a@ejemplo.com", phone: "+54 9 11 1234-5678", address: "Calle 1" };
  data.social = { instagram: "https://instagram.com/x", facebook: "https://facebook.com/x" };
  return data;
}

describe("SEO", () => {
  it("sin dominio: etiquetas para compartir, sin canonical, og:url ni imagen", () => {
    const data = full();
    const seo = seoOf(data, undefined);
    assert.deepEqual(tags(seo), {
      "og:title": data.name,
      "og:description": data.description,
      "og:type": "website",
      "og:locale": "es_AR",
      "og:site_name": data.name,
      "twitter:card": "summary",
    });
    assert.equal(seo.canonical, undefined);
    assert.equal("url" in JSON.parse(seo.jsonLd), false);
  });

  it("con dominio: canonical, og:url y url del negocio con la barra final", () => {
    const seo = seoOf(full(), SITE);
    assert.equal(seo.canonical, "https://ejemplo.com/");
    assert.equal(tags(seo)["og:url"], "https://ejemplo.com/");
    assert.equal(JSON.parse(seo.jsonLd).url, "https://ejemplo.com/");
    assert.equal("og:image" in tags(seo), false);
  });

  it("JSON-LD LocalBusiness con teléfono, email, dirección y redes", () => {
    const data = full();
    assert.deepEqual(JSON.parse(seoOf(data, undefined).jsonLd), {
      "@context": "https://schema.org",
      "@type": "LocalBusiness",
      name: data.name,
      description: data.description,
      telephone: "+54 9 11 1234-5678",
      email: "a@ejemplo.com",
      address: "Calle 1",
      sameAs: ["https://instagram.com/x", "https://facebook.com/x"],
    });
  });

  it("JSON-LD omite lo ausente (dirección, redes y teléfono)", () => {
    const data = full();
    data.contact = { whatsapp: "5491112345678", email: "a@ejemplo.com" };
    delete data.social;
    assert.deepEqual(Object.keys(JSON.parse(seoOf(data, undefined).jsonLd)), ["@context", "@type", "name", "description", "email"]);
  });

  it("un texto con </script> y comillas no cierra el script y se conserva", () => {
    const data = full();
    data.name = 'El "Bar" </script><script>alert(1)';
    const { jsonLd } = seoOf(data, undefined);
    assert.equal(jsonLd.includes("<"), false);
    assert.equal(JSON.parse(jsonLd).name, data.name);
  });

  it("og:locale en los tres idiomas", () => {
    for (const [language, locale] of [["es", "es_AR"], ["en", "en_US"], ["pt", "pt_BR"]]) {
      assert.equal(tags(seoOf({ ...full(), language }, undefined))["og:locale"], locale);
    }
  });

  it("sitemap: la única página con dominio; vacío sin dominio", () => {
    assert.match(sitemapXml(SITE), /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"><url><loc>https:\/\/ejemplo\.com\/<\/loc><\/url><\/urlset>/);
    assert.equal(sitemapXml(undefined).includes("<loc>"), false);
  });

  it("robots: enlaza el sitemap solo con dominio", () => {
    assert.equal(robotsTxt(SITE), "User-agent: *\nAllow: /\nSitemap: https://ejemplo.com/sitemap.xml\n");
    assert.equal(robotsTxt(undefined), "User-agent: *\nAllow: /\n");
  });
});

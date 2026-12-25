// Tests de la analítica con aviso de cookies (odd/tasks/seo-y-analitica.md, T6: S7, S8, S11).
// Ejecutar: node --test scripts/analytics.test.mjs   (o: npm run test:schema)
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applyDefaults, validateSite } from "../src/content/site.schema.ts";
import { CONSENT_TEXT } from "../src/content/ui-text.ts";
import { expiredCookies, readChoice, saveChoice, scriptsToLoad } from "../src/lib/consent.ts";

const load = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));
const withAnalytics = (analytics) => ({ ...load("site.min.json"), analytics });
const codes = (analytics) => validateSite(withAnalytics(analytics)).errors.map((e) => `${e.path}:${e.code}`);

describe("contrato 2.4: analytics", () => {
  it("admite los dos identificadores, solo uno o el objeto vacío", () => {
    for (const analytics of [
      { ga4Id: "G-AB12", metaPixelId: "12345" },
      { ga4Id: `G-${"A".repeat(20)}` },
      { metaPixelId: "1".repeat(20) },
      {},
    ]) {
      assert.deepEqual(codes(analytics), [], JSON.stringify(analytics));
    }
    assert.deepEqual(validateSite(load("analytics.json")).errors, []);
  });

  it("rechaza formatos inválidos", () => {
    for (const ga4Id of ["G-ABC", `G-${"A".repeat(21)}`, "g-abc123", "G-abc123", " G-ABC123", "G-ABC123 ", "G-ABC123\n", 'G-ABC"123', "G-ABC'123", "G-AB</script>", "UA-12345", ""]) {
      assert.deepEqual(codes({ ga4Id }), ["analytics.ga4Id:invalid_analytics_id"], JSON.stringify(ga4Id));
    }
    for (const metaPixelId of ["1234", "1".repeat(21), "12345a", "123 456", '12345"', "12345</script>", "12345\n", ""]) {
      assert.deepEqual(codes({ metaPixelId }), ["analytics.metaPixelId:invalid_analytics_id"], JSON.stringify(metaPixelId));
    }
    assert.deepEqual(codes({ metaPixelId: 12345 }), ["analytics.metaPixelId:invalid_type"]);
    assert.deepEqual(codes({ gtmId: "GTM-1" }), ["analytics.gtmId:unrecognized_field"]);
  });

  it("un objeto vacío equivale a no tenerlo", () => {
    assert.equal("analytics" in applyDefaults(withAnalytics({})), false);
    assert.equal("analytics" in applyDefaults(load("site.min.json")), false);
    assert.deepEqual(applyDefaults(withAnalytics({ metaPixelId: "12345" })).analytics, { metaPixelId: "12345" });
  });
});

describe("textos del aviso", () => {
  it("son los de S11 en los tres idiomas", () => {
    const texts = Object.fromEntries(Object.entries(CONSENT_TEXT).map(([l, t]) => [l, Object.values(t)]));
    assert.deepEqual(texts, {
      es: ["Esta web usa cookies para medir las visitas.", "Esta web usa cookies para medir las visitas y la publicidad.", "Aceptar", "Rechazar", "Preferencias de cookies"],
      en: ["This site uses cookies to measure visits.", "This site uses cookies to measure visits and advertising.", "Accept", "Reject", "Cookie preferences"],
      pt: ["Este site usa cookies para medir as visitas.", "Este site usa cookies para medir as visitas e a publicidade.", "Aceitar", "Recusar", "Preferências de cookies"],
    });
  });
});

function memory(initial) {
  const map = new Map(initial === undefined ? [] : [["cookie-consent", initial]]);
  const storage = {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
  return () => storage;
}
const broken = () => {
  throw new Error("SecurityError");
};

describe("decisión de consentimiento", () => {
  const ids = { ga4: "G-AB12", pixel: "12345" };
  const gtag = "https://www.googletagmanager.com/gtag/js?id=G-AB12";
  const fbevents = "https://connect.facebook.net/en_US/fbevents.js";

  it("lee la elección guardada; ausente, desconocida o ilegible es sin elección", () => {
    assert.equal(readChoice(memory("accepted")), "accepted");
    assert.equal(readChoice(memory("rejected")), "rejected");
    assert.equal(readChoice(memory()), null);
    assert.equal(readChoice(memory("yes")), null);
    assert.equal(readChoice(broken), null);
  });

  it("guarda la elección; si no puede escribir no falla ni deja la anterior", () => {
    const storage = memory();
    saveChoice(storage, "rejected");
    assert.equal(readChoice(storage), "rejected");
    assert.doesNotThrow(() => saveChoice(broken, "accepted"));
    const full = memory("accepted");
    full().setItem = broken;
    saveChoice(full, "rejected");
    assert.equal(readChoice(full), null);
  });

  it("solo carga lo que haya y solo si aceptó", () => {
    assert.deepEqual(scriptsToLoad("accepted", ids), [gtag, fbevents]);
    assert.deepEqual(scriptsToLoad("accepted", { ga4: "G-AB12" }), [gtag]);
    assert.deepEqual(scriptsToLoad("accepted", { pixel: "12345" }), [fbevents]);
    assert.deepEqual(scriptsToLoad("rejected", ids), []);
    assert.deepEqual(scriptsToLoad(null, ids), []);
  });

  it("caduca las cookies _ga*, _fbp y _fbc en el host y sus dominios, y ninguna otra", () => {
    const expired = expiredCookies("_ga=1; _ga_AB12=2; _fbp=3; _fbc=4; sesion=5; x_ga=6; _fbpx=7", "www.a.com");
    const names = [...new Set(expired.map((c) => c.split("=")[0]))];
    assert.deepEqual(names, ["_ga", "_ga_AB12", "_fbp", "_fbc"]);
    assert.deepEqual(expired.filter((c) => c.startsWith("_ga=")), [
      "_ga=; Max-Age=0; path=/",
      "_ga=; Max-Age=0; path=/; domain=www.a.com",
      "_ga=; Max-Age=0; path=/; domain=a.com",
    ]);
    assert.deepEqual(expiredCookies("", "a.com"), []);
  });
});

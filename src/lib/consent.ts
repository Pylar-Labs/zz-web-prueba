// Decisiones del aviso de cookies: elección guardada, qué cargar y qué cookies borrar. Sin DOM.
// Lo importan también scripts de Node (type stripping): sin alias `@/`.
export const CONSENT_KEY = "cookie-consent";
export type Choice = "accepted" | "rejected";
// Función y no el objeto: el propio acceso a `localStorage` puede lanzar.
type GetStorage = () => Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function readChoice(storage: GetStorage): Choice | null {
  try {
    const value = storage().getItem(CONSENT_KEY);
    return value === "accepted" || value === "rejected" ? value : null;
  } catch {
    return null;
  }
}

export function saveChoice(storage: GetStorage, choice: Choice): void {
  try {
    storage().setItem(CONSENT_KEY, choice);
  } catch {
    // Sin poder escribir queda "sin elección": no puede sobrevivir una aceptación anterior.
    try {
      storage().removeItem(CONSENT_KEY);
    } catch {
      // Sin almacenamiento no hay nada que quitar.
    }
  }
}

export function scriptsToLoad(choice: Choice | null, ids: { ga4?: string; pixel?: string }): string[] {
  if (choice !== "accepted") return [];
  return [
    ...(ids.ga4 ? [`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ids.ga4)}`] : []),
    ...(ids.pixel ? ["https://connect.facebook.net/en_US/fbevents.js"] : []),
  ];
}

// Asignaciones de `document.cookie` que borran las cookies propias de Google y Meta. Se crean en el
// dominio más alto posible, así que se caducan en el host y en cada dominio padre.
export function expiredCookies(cookies: string, hostname: string): string[] {
  const labels = hostname.split(".");
  const domains = ["", ...labels.slice(0, -1).map((_, i) => `; domain=${labels.slice(i).join(".")}`)];
  return cookies
    .split(";")
    .map((pair) => pair.split("=")[0].trim())
    .filter((name) => /^(_ga|_fbp$|_fbc$)/.test(name))
    .flatMap((name) => domains.map((domain) => `${name}=; Max-Age=0; path=/${domain}`));
}

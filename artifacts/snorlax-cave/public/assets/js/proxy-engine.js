export const PROXY_PREFERENCES_VERSION = "scramjet-duckduckgo-v1";

export function migrateProxyPreferences(storage = localStorage) {
  try {
    if (storage.getItem("proxyPreferencesVersion") === PROXY_PREFERENCES_VERSION) return false;
    storage.setItem("proxyEngine", "scramjet");
    storage.setItem("searchEngine", "duckduckgo");
    storage.setItem("proxyPreferencesVersion", PROXY_PREFERENCES_VERSION);
    return true;
  } catch (error) {
    console.warn("Could not update the default proxy preferences:", error);
    return false;
  }
}

export function resolveProxyEngine(selection) {
  if (selection === "titan") {
    throw new Error(
      "Titan is not yet an independent proxy engine. Select Ultraviolet or Scramjet in Settings.",
    );
  }

  return selection === "uv" ? "uv" : "scramjet";
}

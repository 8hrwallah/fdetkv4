export const PROXY_PREFERENCES_VERSION = "scramjet-google-v2";

export function migrateProxyPreferences(storage = localStorage) {
  try {
    const version = storage.getItem("proxyPreferencesVersion");
    if (version === PROXY_PREFERENCES_VERSION) return false;

    if (version === "scramjet-duckduckgo-v1") {
      const searchEngine = storage.getItem("searchEngine");
      if (!["google", "brave"].includes(searchEngine)) {
        storage.setItem("searchEngine", "google");
      }
    } else {
      storage.setItem("proxyEngine", "scramjet");
      storage.setItem("searchEngine", "google");
    }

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

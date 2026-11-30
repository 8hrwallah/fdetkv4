import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import {
  migrateProxyPreferences,
  PROXY_PREFERENCES_VERSION,
} from "../artifacts/snorlax-cave/public/assets/js/proxy-engine.js";

const functionsSource = await readFile(
  new URL("../artifacts/snorlax-cave/public/assets/js/functions.js", import.meta.url),
  "utf8",
);
const settingsSource = await readFile(
  new URL("../artifacts/snorlax-cave/public/Settings.html", import.meta.url),
  "utf8",
);
const portalSource = await readFile(
  new URL("../artifacts/snorlax-cave/public/assets/js/portal-proxy.js", import.meta.url),
  "utf8",
);

function runFunctions(initialValues = new Map()) {
  const locations = [];
  const localStorage = {
    getItem: (key) => initialValues.get(key) ?? null,
    setItem: (key, value) => initialValues.set(key, value),
    removeItem: (key) => initialValues.delete(key),
  };
  const window = {
    location: {
      href: "https://portal.example/",
      assign: (url) => locations.push(url),
    },
    navigator: {
      serviceWorker: {
        register: async () => ({ active: { state: "activated" } }),
      },
    },
    waitForActiveServiceWorker: async (registration) => registration.active,
    "__uv$config": {
      prefix: "/service/",
      encodeUrl: (url) => `encoded:${url}`,
    },
  };
  const sandbox = {
    document: { addEventListener() {} },
    localStorage,
    URL,
    window,
    console: { warn() {}, error() {} },
  };
  vm.runInNewContext(functionsSource, sandbox);
  return { sandbox, values: initialValues, locations };
}

test("legacy UV and Google preferences migrate to Scramjet and retain Google", async () => {
  const { sandbox, values, locations } = runFunctions(new Map([
    ["proxyEngine", "uv"],
    ["searchEngine", "google"],
  ]));

  assert.equal(values.get("proxyEngine"), "scramjet");
  assert.equal(values.get("searchEngine"), "google");
  assert.equal(values.get("proxyPreferencesVersion"), PROXY_PREFERENCES_VERSION);
  await sandbox.openProxyTarget("https://example.com");
  assert.equal(values.get("proxyEngine"), "scramjet");
  assert.deepEqual(locations, ["/portal"]);
});

test("the previous DuckDuckGo defaults migrate to Google without resetting proxy choice", () => {
  const values = new Map([
    ["proxyPreferencesVersion", "scramjet-duckduckgo-v1"],
    ["proxyEngine", "uv"],
    ["searchEngine", "duckduckgo"],
  ]);
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };

  assert.equal(migrateProxyPreferences(storage), true);
  assert.equal(values.get("proxyEngine"), "uv");
  assert.equal(values.get("searchEngine"), "google");
  assert.equal(values.get("proxyPreferencesVersion"), PROXY_PREFERENCES_VERSION);
});

test("a later UV selection remains effective after the defaults migration", async () => {
  const values = new Map([
    ["proxyPreferencesVersion", PROXY_PREFERENCES_VERSION],
    ["proxyEngine", "uv"],
    ["searchEngine", "brave"],
  ]);
  const { sandbox, locations } = runFunctions(values);
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };

  assert.equal(migrateProxyPreferences(storage), false);
  assert.equal(values.get("proxyEngine"), "uv");
  assert.equal(values.get("searchEngine"), "brave");
  await sandbox.openProxyTarget("https://example.com");
  assert.equal(values.get("encodedUrl"), "encoded:https://example.com/");
  assert.deepEqual(locations, ["/portal"]);
});

test("Settings lists Scramjet and Google as the defaults", () => {
  const scramjetOption = settingsSource.indexOf('<option value="scramjet">');
  const ultravioletOption = settingsSource.indexOf('<option value="uv">');
  const googleOption = settingsSource.indexOf('<option value="google">');
  const duckDuckGoOption = settingsSource.indexOf('<option value="duckduckgo">');

  assert.ok(scramjetOption >= 0 && scramjetOption < ultravioletOption);
  assert.ok(googleOption >= 0 && googleOption < duckDuckGoOption);
});

test("search results bypass a failed proxy startup", () => {
  assert.match(portalSource, /isSearchUrl\(target\.href\)/);
  assert.match(portalSource, /Search proxy startup failed; opening results directly/);
  assert.match(portalSource, /window\.location\.assign\(target\.href\)/);
});

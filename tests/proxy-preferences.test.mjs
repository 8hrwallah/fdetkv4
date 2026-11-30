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

test("legacy UV and Google defaults migrate to Scramjet and DuckDuckGo", async () => {
  const { sandbox, values, locations } = runFunctions(new Map([
    ["proxyEngine", "uv"],
    ["searchEngine", "google"],
  ]));

  assert.equal(values.get("proxyEngine"), "scramjet");
  assert.equal(values.get("searchEngine"), "duckduckgo");
  assert.equal(values.get("proxyPreferencesVersion"), PROXY_PREFERENCES_VERSION);
  await sandbox.openProxyTarget("https://example.com");
  assert.equal(values.get("proxyEngine"), "scramjet");
  assert.deepEqual(locations, ["/portal"]);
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

test("Settings lists Scramjet and DuckDuckGo as the defaults", () => {
  const scramjetOption = settingsSource.indexOf('<option value="scramjet">');
  const ultravioletOption = settingsSource.indexOf('<option value="uv">');
  const duckDuckGoOption = settingsSource.indexOf('<option value="duckduckgo">');
  const googleOption = settingsSource.indexOf('<option value="google">');

  assert.ok(scramjetOption >= 0 && scramjetOption < ultravioletOption);
  assert.ok(duckDuckGoOption >= 0 && duckDuckGoOption < googleOption);
});

test("DuckDuckGo search results bypass a failed proxy startup", () => {
  assert.match(portalSource, /isDuckDuckGoSearchUrl\(target\.href\)/);
  assert.match(portalSource, /Search proxy startup failed; opening DuckDuckGo results directly/);
  assert.match(portalSource, /window\.location\.assign\(target\.href\)/);
});

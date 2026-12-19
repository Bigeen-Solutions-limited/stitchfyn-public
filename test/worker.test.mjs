import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import worker from "../worker/index.mjs";

const SITE = "https://www.stitchfyn.com";

async function send(body, { method = "POST", origin = SITE, path = "/api/click" } = {}) {
  const points = [];
  const env = {
    CLICKS: { writeDataPoint: (point) => points.push(point) },
    ASSETS: { fetch: async () => new Response("static page") },
  };
  const headers = origin ? { Origin: origin } : {};
  const request = new Request(SITE + path, { method, headers, body: method === "GET" ? undefined : body });
  return { response: await worker.fetch(request, env), points };
}
const click = (button, page = "/") => JSON.stringify({ button, page });

test("a click is stored with its button and page, and nothing else", async () => {
  const { response, points } = await send(click("whatsapp-hero", "/pricing"));
  assert.equal(response.status, 204);
  assert.deepEqual(points, [{ blobs: ["whatsapp-hero", "/pricing"], doubles: [1], indexes: ["whatsapp-hero"] }]);
});

test("bad clicks are refused and not stored", async () => {
  const bad = [
    ["not json", 400], ["null", 400], ["{}", 400], [click("free-money"), 400], [click(7), 400],
    [click("signup-hero", "/<script>"), 400], [click("signup-hero", "x".repeat(400)), 400],
  ];
  for (const [body, status] of bad) {
    const { response, points } = await send(body);
    assert.equal(response.status, status, body);
    assert.equal(points.length, 0, body);
  }
});

test("other websites, missing origins and other methods are refused", async () => {
  assert.equal((await send(click("signup-hero"), { origin: "https://example.com" })).response.status, 403);
  assert.equal((await send(click("signup-hero"), { origin: null })).response.status, 403);
  assert.equal((await send(null, { method: "GET" })).response.status, 405);
});

test("every other path is the static site", async () => {
  const { response } = await send(null, { method: "GET", path: "/pricing" });
  assert.equal(await response.text(), "static page");
});

test("every Get started and WhatsApp button on every page has a name the Worker accepts", async () => {
  const root = new URL("../", import.meta.url);
  for (const file of readdirSync(root).filter((name) => name.endsWith(".html"))) {
    const html = readFileSync(new URL(file, root), "utf8");
    for (const [tag] of html.matchAll(/<a\b[^>]*>/g)) {
      if (!/data-app-link="\/signup"|href="https:\/\/wa\.me\//.test(tag)) continue;
      const name = tag.match(/data-track="([^"]*)"/)?.[1];
      assert.ok(name, `${file}: no data-track on ${tag}`);
      assert.equal((await send(click(name))).response.status, 204, `${file}: ${name}`);
    }
  }
});

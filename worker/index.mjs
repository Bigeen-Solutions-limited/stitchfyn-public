// Counts clicks on the buttons that matter for leads (DEC-012 kept Google Analytics out).
//
// main.js sends { button, page } to POST /api/click, and this writes one data point to
// Cloudflare Analytics Engine. Nothing about the visitor is stored: no cookie, IP
// address, device or identifier. Every other request goes to the static site.

// Only names and pages shaped like ours are stored, so junk requests can't fill the report
const BUTTON = /^(signup|whatsapp|plan|notify|share)-[a-z][a-z-]{0,39}$/;
const PAGE = /^\/[a-z0-9-]{0,40}$/;
// A real body is under 120 characters
const MAX_BODY = 300;

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== "/api/click") return env.ASSETS.fetch(request);
    return countClick(request, env);
  },
};

async function countClick(request, env) {
  if (request.method !== "POST") {
    return new Response(null, { status: 405, headers: { Allow: "POST" } });
  }
  // Browsers always send Origin on a POST, so this turns away other websites
  if (request.headers.get("Origin") !== new URL(request.url).origin) {
    return new Response(null, { status: 403 });
  }

  const click = parseClick(await request.text());
  if (!click) return new Response(null, { status: 400 });

  // blob1 = button, blob2 = page. scripts/click-report.mjs reads them in this order.
  env.CLICKS.writeDataPoint({
    blobs: [click.button, click.page],
    doubles: [1],
    indexes: [click.button],
  });
  return new Response(null, { status: 204 });
}

function parseClick(body) {
  if (body.length > MAX_BODY) return null;
  let click;
  try {
    click = JSON.parse(body);
  } catch {
    return null; // not JSON: answered with 400
  }
  if (typeof click?.button !== "string" || !BUTTON.test(click.button)) return null;
  if (typeof click.page !== "string" || !PAGE.test(click.page)) return null;
  return click;
}

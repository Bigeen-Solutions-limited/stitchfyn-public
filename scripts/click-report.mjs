// Prints how many times each tracked button was clicked.
//
//   node scripts/click-report.mjs       the last 7 days
//   node scripts/click-report.mjs 30    the last 30 days (Cloudflare keeps about 90)
//
// Needs two environment variables; never commit them:
//   CLOUDFLARE_ACCOUNT_ID   the account that runs the stitchfyn-public Worker
//   CLOUDFLARE_API_TOKEN    a token with only the "Account Analytics: Read" permission

const days = Number(process.argv[2] ?? 7);
if (!Number.isInteger(days) || days < 1 || days > 90) {
  console.error("Give a whole number of days from 1 to 90.");
  process.exit(1);
}
const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } = process.env;
if (!account || !token) {
  console.error("Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN first (see README, Click counting).");
  process.exit(1);
}

// _sample_interval: Cloudflare may keep one row for several clicks when traffic is heavy
const query = `
  SELECT blob1 AS button, blob2 AS page, SUM(_sample_interval) AS clicks
  FROM stitchfyn_clicks
  WHERE timestamp > NOW() - INTERVAL '${days}' DAY
  GROUP BY button, page
  ORDER BY clicks DESC
  FORMAT JSON`;

const response = await fetch(
  `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(account)}/analytics_engine/sql`,
  { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: query },
);
if (!response.ok) {
  console.error(`Cloudflare answered ${response.status}: ${await response.text()}`);
  process.exit(1);
}

const rows = (await response.json()).data.map((row) => ({ ...row, clicks: Number(row.clicks) }));
const total = (test) => rows.filter((row) => test(row.button)).reduce((sum, row) => sum + row.clicks, 0);

console.log(`Last ${days} days`);
console.log(`  Get started: ${total((b) => b.startsWith("signup-") || b === "plan-starter")}`);
console.log(`  WhatsApp:    ${total((b) => b.startsWith("whatsapp-"))}`);
console.log(`  Pro and Max: ${total((b) => b.startsWith("notify-"))} (Tell me when it's ready)`);
console.log(`  Shared:      ${total((b) => b.startsWith("share-"))} (Send StitchFYN to my tailor)`);
if (rows.length) console.table(rows);

// Stocks the question bank so lessons start straight away. Each topic costs two AI requests.
//   node --env-file=.env.local scripts/stock-bank.mjs P6/maths/whole-numbers/foundation [more ...]
//   node --env-file=.env.local scripts/stock-bank.mjs --lowest 4      # four rounds of the three lowest topics
// The app must be running with the same CRON_SECRET.
const BASE = process.env.BASE_URL || "http://localhost:3210"; const secret = process.env.CRON_SECRET;
if (!secret) throw new Error("Set CRON_SECRET in .env.local (any long random text), then restart the app.");
const call = async (query = "") => {
  const res = await fetch(`${BASE}/api/cron/stock-bank${query}`, { headers: { Authorization: `Bearer ${secret}` } }); const json = await res.json();
  if (!res.ok) throw new Error(json.error ?? res.statusText);
  for (const a of json.data.added) console.log(`${a.topic}: ${a.added} checked questions added`);
};
const args = process.argv.slice(2);
if (args[0] === "--lowest") for (let i = 0; i < Number(args[1] ?? 1); i++) await call();
else await Promise.all(args.map((a) => { const [grade, subject, topic, difficulty] = a.split("/"); return call(`?${new URLSearchParams({ grade, subject, topic, difficulty })}`); }));

// Builds assets/activity-light.svg and assets/activity-dark.svg.
// Usage:  GH_TOKEN=xxx GH_LOGIN=mrmamshad node scripts/generate-stats.mjs
//         node scripts/generate-stats.mjs --data file.json
// file.json: { "days": [{ "date", "count" }], "years": [{ "year", "count" }] }
// Node 18+ only, no npm packages needed.

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const LOGIN = process.env.GH_LOGIN || "mrmamshad";
const at = (p) => fileURLToPath(new URL(p, import.meta.url));

async function gql(query) {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `bearer ${process.env.GH_TOKEN}`,
      "Content-Type": "application/json",
      "User-Agent": "profile-stats",
    },
    body: JSON.stringify({ query, variables: { login: LOGIN } }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(`GitHub API error: ${JSON.stringify(json.errors || json)}`);
  return json.data.user;
}

async function load() {
  const i = process.argv.indexOf("--data");
  if (i > 0) return JSON.parse(readFileSync(process.argv[i + 1], "utf8"));
  if (!process.env.GH_TOKEN) throw new Error("GH_TOKEN is missing");

  const { contributionsCollection: c } = await gql(
    `query($login:String!){ user(login:$login){ contributionsCollection{
      contributionYears
      contributionCalendar{ weeks{ contributionDays{ date contributionCount } } }
    } } }`
  );
  const years = [...c.contributionYears].sort();
  const totals = await gql(
    `query($login:String!){ user(login:$login){ ${years.map((y) =>
      `y${y}: contributionsCollection(from:"${y}-01-01T00:00:00Z", to:"${y}-12-31T23:59:59Z"){ contributionCalendar{ totalContributions } }`
    ).join("\n")} } }`
  );
  return {
    days: c.contributionCalendar.weeks.flatMap((w) =>
      w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount }))
    ),
    years: years.map((y) => ({ year: y, count: totals[`y${y}`].contributionCalendar.totalContributions })),
  };
}

const fmt = (n) => n.toLocaleString("en-US");
const FONT = readFileSync(at("host-grotesk.woff2")).toString("base64");
const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const THEMES = {
  light: { text: "#0b0b0c", muted: "#5d5d63", bar: "#d3d2cc", accent: "#1f5eff" },
  dark: { text: "#f5f5f2", muted: "#a1a1a8", bar: "#3a3a40", accent: "#3d7bff" },
};

function render({ days, years }, c) {
  const W = 1000, base = 284, barMax = 168;
  // One bar per calendar week, Sunday to Saturday.
  const weeks = [];
  for (const d of days) {
    if (!weeks.length || new Date(d.date).getUTCDay() === 0) weeks.push({ start: d.date, count: 0 });
    weeks.at(-1).count += d.count;
  }
  const total = days.reduce((s, d) => s + d.count, 0);
  const max = Math.max(1, ...weeks.map((w) => w.count));
  const peak = weeks.findIndex((w) => w.count === max);
  const step = W / weeks.length, bw = step - 4;
  const o = [];

  o.push(`<text y="52" font-size="56" font-weight="600" letter-spacing="-2" fill="${c.text}">${fmt(total)}</text>`);
  o.push(`<text y="84" font-size="20" fill="${c.muted}">contributions in the last year</text>`);

  let month = "", labelX = -99;
  weeks.forEach((w, i) => {
    const x = i * step, h = w.count ? Math.max(4, (w.count / max) * barMax) : 2;
    o.push(`<rect x="${x.toFixed(1)}" y="${(base - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="${i === peak ? c.accent : c.bar}"/>`);
    const m = MONTHS[new Date(w.start).getUTCMonth()];
    if (m !== month && x - labelX > 44 && x < W - 30) {
      o.push(`<text x="${x.toFixed(1)}" y="${base + 26}" font-size="16" fill="${c.muted}">${m}</text>`);
      labelX = x;
    }
    month = m;
  });
  if (peak >= 0) {
    const px = peak * step + bw / 2;
    const side = px > W - 120 ? "end" : px < 120 ? "start" : "middle";
    const [, pm, pd] = weeks[peak].start.split("-").map(Number);
    o.push(`<text x="${px.toFixed(1)}" y="${base - barMax - 12}" text-anchor="${side}" font-size="16" font-weight="500" fill="${c.accent}">${fmt(max)} in the week of ${MONTHS[pm - 1]} ${pd}</text>`);
  }

  // Totals by year
  const top = base + 64, shown = years.slice(-6), col = W / Math.max(1, shown.length);
  o.push(`<rect y="${top}" width="${W}" height="1" fill="${c.bar}"/>`);
  shown.forEach((y, i) => {
    o.push(`<text x="${i * col}" y="${top + 44}" font-size="24" font-weight="500" fill="${c.text}">${fmt(y.count)}</text>`);
    o.push(`<text x="${i * col}" y="${top + 70}" font-size="16" fill="${c.muted}">${y.year}</text>`);
  });
  const H = top + 80;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${fmt(total)} GitHub contributions in the last year">
<style>@font-face{font-family:H;font-weight:300 800;src:url(data:font/woff2;base64,${FONT})}text{font-family:H,'Segoe UI',Helvetica,Arial,sans-serif;font-variant-numeric:tabular-nums}</style>
${o.join("\n")}
</svg>
`;
}

const data = await load();
for (const [name, colors] of Object.entries(THEMES)) writeFileSync(at(`../assets/activity-${name}.svg`), render(data, colors));
console.log("Wrote assets/activity-light.svg and assets/activity-dark.svg");

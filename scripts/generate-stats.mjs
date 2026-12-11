// Builds assets/activity.svg from the GitHub GraphQL API.
// Usage:  GH_TOKEN=xxx GH_LOGIN=mrmamshad node scripts/generate-stats.mjs
//         node scripts/generate-stats.mjs --demo   (sample numbers, no token)
// Node 18+ only, no npm packages needed.

import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = resolve(ROOT, "assets/activity.svg");
const LOGIN = process.env.GH_LOGIN || "mrmamshad";
const TOKEN = process.env.GH_TOKEN;
const DEMO = process.argv.includes("--demo");

async function gql(query, variables = {}) {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `bearer ${TOKEN}`,
      "Content-Type": "application/json",
      "User-Agent": "profile-stats",
    },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) {
    throw new Error(`GitHub API error: ${JSON.stringify(json.errors || json)}`);
  }
  return json.data;
}

async function loadReal() {
  if (!TOKEN) throw new Error("GH_TOKEN is missing. Add the GH_STATS_TOKEN secret.");
  const base = await gql(
    `query($login:String!){
      user(login:$login){
        createdAt
        repositories(privacy:PUBLIC, ownerAffiliations:OWNER){ totalCount }
        contributionsCollection{
          contributionYears
          totalCommitContributions
          restrictedContributionsCount
          totalPullRequestContributions
          totalPullRequestReviewContributions
          contributionCalendar{
            totalContributions
            weeks{ contributionDays{ date contributionCount } }
          }
        }
      }
    }`,
    { login: LOGIN }
  );
  const u = base.user;
  const cc = u.contributionsCollection;

  // One aliased query for every year's total.
  const years = [...cc.contributionYears].sort((a, b) => a - b);
  const parts = years.map(
    (y) =>
      `y${y}: contributionsCollection(from:"${y}-01-01T00:00:00Z", to:"${y}-12-31T23:59:59Z"){ contributionCalendar{ totalContributions } }`
  );
  const yearData = await gql(
    `query($login:String!){ user(login:$login){ ${parts.join("\n")} } }`,
    { login: LOGIN }
  );
  const byYear = years.map((y) => ({
    year: y,
    count: yearData.user[`y${y}`].contributionCalendar.totalContributions,
  }));

  const days = cc.contributionCalendar.weeks.flatMap((w) => w.contributionDays);
  return {
    lifetime: byYear.reduce((s, y) => s + y.count, 0),
    contributions: cc.contributionCalendar.totalContributions,
    commits: cc.totalCommitContributions,
    activeDays: days.filter((d) => d.contributionCount > 0).length,
    prs: cc.totalPullRequestContributions,
    reviews: cc.totalPullRequestReviewContributions,
    publicRepos: u.repositories.totalCount,
    since: new Date(u.createdAt).getUTCFullYear(),
    weeks: cc.contributionCalendar.weeks.map((w) => w.contributionDays),
    byYear,
  };
}

function loadDemo() {
  // Deterministic sample data so the preview looks the same every run.
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const weeks = [];
  const start = new Date(Date.UTC(2025, 11, 7));
  for (let w = 0; w < 53; w++) {
    const week = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(start.getTime() + (w * 7 + d) * 864e5);
      const busy = d > 0 && d < 6 ? 0.82 : 0.4;
      const count = rnd() < busy ? Math.floor(rnd() * rnd() * 14) + 1 : 0;
      week.push({ date: date.toISOString().slice(0, 10), contributionCount: count });
    }
    weeks.push(week);
  }
  const days = weeks.flat();
  const contributions = days.reduce((s, d) => s + d.contributionCount, 0);
  const byYear = [
    { year: 2019, count: 34 }, { year: 2020, count: 61 }, { year: 2021, count: 188 },
    { year: 2022, count: 402 }, { year: 2023, count: 655 }, { year: 2024, count: 1120 },
    { year: 2025, count: 1384 }, { year: 2026, count: contributions },
  ];
  return {
    lifetime: byYear.reduce((s, y) => s + y.count, 0),
    contributions,
    commits: Math.round(contributions * 0.86),
    activeDays: days.filter((d) => d.contributionCount > 0).length,
    prs: 18, reviews: 4, publicRepos: 21, since: 2019,
    weeks, byYear,
  };
}

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (n) => Number(n).toLocaleString("en-US");

const FONT = `-apple-system,'Segoe UI',Helvetica,Arial,sans-serif`;
const C = {
  bg: "#0d1b21", border: "#1f4b4f", title: "#f1f5f4", text: "#d6e4e2",
  muted: "#7f9a98", accent: "#2dd4bf",
  levels: ["#13292d", "#0f4d4a", "#11756c", "#14a394", "#2dd4bf"],
};

function render(s) {
  const W = 1000, PAD = 40;
  let y = 0;
  const out = [];

  // Header
  out.push(`<rect x="${PAD}" y="34" width="28" height="3" rx="1.5" fill="${C.accent}"/>`);
  out.push(`<text x="${PAD}" y="62" font-size="20" font-weight="700" fill="${C.title}">Engineering activity</text>`);
  out.push(`<text x="${PAD}" y="82" font-size="11.5" fill="${C.muted}">Public and private contributions, as GitHub counts them</text>`);

  // Stat grid: 4 columns x 2 rows
  const stats = [
    [fmt(s.lifetime), "LIFETIME CONTRIBUTIONS"],
    [fmt(s.contributions), "CONTRIBUTIONS · 365 DAYS"],
    [fmt(s.commits), "COMMITS · 365 DAYS"],
    [fmt(s.activeDays), "ACTIVE DAYS · 365 DAYS"],
    [fmt(s.prs), "PULL REQUESTS · 365 DAYS"],
    [fmt(s.reviews), "PR REVIEWS · 365 DAYS"],
    [fmt(s.publicRepos), "PUBLIC REPOSITORIES"],
    [String(s.since), "ON GITHUB SINCE"],
  ];
  const colW = (W - PAD * 2) / 4;
  stats.forEach(([v, label], i) => {
    const x = PAD + (i % 4) * colW;
    const top = 104 + Math.floor(i / 4) * 64;
    out.push(`<text x="${x}" y="${top + 26}" font-size="26" font-weight="700" fill="${C.title}">${esc(v)}</text>`);
    out.push(`<text x="${x}" y="${top + 44}" font-size="10" font-weight="600" letter-spacing="1.1" fill="${C.muted}">${esc(label)}</text>`);
  });
  y = 104 + 128 + 14;

  // Contribution calendar
  out.push(`<text x="${PAD}" y="${y + 12}" font-size="12" font-weight="600" fill="${C.text}">Last 365 days</text>`);
  y += 26;
  const nonZero = s.weeks.flat().map((d) => d.contributionCount).filter((n) => n > 0).sort((a, b) => a - b);
  const q = (p) => nonZero.length ? nonZero[Math.min(nonZero.length - 1, Math.floor(nonZero.length * p))] : 1;
  const cuts = [q(0.25), q(0.5), q(0.75)];
  const level = (n) => (n <= 0 ? 0 : n <= cuts[0] ? 1 : n <= cuts[1] ? 2 : n <= cuts[2] ? 3 : 4);
  const cols = s.weeks.length;
  const step = Math.min(17, (W - PAD * 2) / cols);
  const cell = step - 4;
  s.weeks.forEach((week, wi) => {
    week.forEach((d) => {
      const dow = new Date(d.date + "T00:00:00Z").getUTCDay();
      out.push(
        `<rect x="${(PAD + wi * step).toFixed(1)}" y="${(y + dow * step).toFixed(1)}" width="${cell.toFixed(1)}" height="${cell.toFixed(1)}" rx="2.5" fill="${C.levels[level(d.contributionCount)]}"><title>${esc(d.date)}: ${d.contributionCount}</title></rect>`
      );
    });
  });
  y += 7 * step + 6;
  // legend
  const lx = W - PAD - 5 * 14 - 70;
  out.push(`<text x="${lx}" y="${y + 10}" font-size="10" fill="${C.muted}">Less</text>`);
  C.levels.forEach((c, i) => out.push(`<rect x="${lx + 28 + i * 14}" y="${y + 1}" width="10" height="10" rx="2" fill="${c}"/>`));
  out.push(`<text x="${lx + 28 + 5 * 14 + 4}" y="${y + 10}" font-size="10" fill="${C.muted}">More</text>`);
  y += 30;

  // Contributions by year
  out.push(`<text x="${PAD}" y="${y + 12}" font-size="12" font-weight="600" fill="${C.text}">Contributions by year</text>`);
  y += 28;
  const barMaxH = 90;
  const max = Math.max(1, ...s.byYear.map((b) => b.count));
  const slot = (W - PAD * 2) / Math.max(1, s.byYear.length);
  const bw = Math.min(46, slot * 0.55);
  const base = y + 16 + barMaxH;
  s.byYear.forEach((b, i) => {
    const h = b.count > 0 ? Math.max(3, (b.count / max) * barMaxH) : 2;
    const cx = PAD + slot * i + slot / 2;
    out.push(`<rect x="${(cx - bw / 2).toFixed(1)}" y="${(base - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="${C.accent}" fill-opacity="${b.count === max ? 1 : 0.78}"/>`);
    out.push(`<text x="${cx}" y="${(base - h - 6).toFixed(1)}" font-size="10.5" font-weight="600" text-anchor="middle" fill="${C.text}">${fmt(b.count)}</text>`);
    out.push(`<text x="${cx}" y="${base + 16}" font-size="10.5" text-anchor="middle" fill="${C.muted}">${b.year}</text>`);
  });
  y = base + 44;

  const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
  const note = DEMO ? "Sample numbers for preview only" : `Updated ${stamp} UTC · totals follow GitHub's contribution rules`;
  out.push(`<text x="${PAD}" y="${y}" font-size="10" fill="${C.muted}">${esc(note)}</text>`);
  const H = y + 24;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="GitHub engineering activity for ${esc(LOGIN)}">
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="10" fill="${C.bg}" stroke="${C.border}"/>
<g font-family="${FONT}">
${out.join("\n")}
</g>
</svg>
`;
}

const data = DEMO ? loadDemo() : await loadReal();
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, render(data));
console.log(`Wrote ${OUT} (${DEMO ? "demo" : LOGIN})`);

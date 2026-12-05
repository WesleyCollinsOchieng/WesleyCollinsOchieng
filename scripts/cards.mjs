// Draws the profile README graphics in the style of Lumen: a dark card,
// white type and quiet grey detail. Runs daily from GitHub Actions.
//
//   GITHUB_TOKEN=... GH_USER=name node scripts/cards.mjs out/
//   node scripts/cards.mjs out/ sample.json   (offline, from saved data)
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';

const [outDir = 'dist', sample] = process.argv.slice(2);
const user = process.env.GH_USER || 'WesleyCollinsOchieng';
mkdirSync(outDir, { recursive: true });

const FONT = "'Segoe UI', -apple-system, BlinkMacSystemFont, Inter, Helvetica, Arial, sans-serif";
const BG = '#0b0d12', CARD = '#14171d', LINE = '#22262e', DIM = '#8b919c', TEXT = '#f2f3f5';

async function load() {
  if (sample) return JSON.parse(readFileSync(sample, 'utf8'));
  const query = `query($login: String!) { user(login: $login) {
    contributionsCollection { contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } } }
    repositories(ownerAffiliations: OWNER, privacy: PUBLIC) { totalCount }
  } }`;
  const r = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${process.env.GITHUB_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { login: user } }),
  });
  const j = await r.json();
  if (!j.data) throw new Error(JSON.stringify(j.errors || j));
  return j.data.user;
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

function stats(u) {
  const cal = u.contributionsCollection.contributionCalendar;
  const days = cal.weeks.flatMap(w => w.contributionDays);
  const weeks = cal.weeks.map(w => w.contributionDays.reduce((a, d) => a + d.contributionCount, 0));
  let longest = 0, run = 0;
  for (const d of days) { run = d.contributionCount ? run + 1 : 0; longest = Math.max(longest, run); }
  let current = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].contributionCount) current++;
    else if (i < days.length - 1) break; // today may still be empty
  }
  const byDow = [0, 0, 0, 0, 0, 0, 0];
  for (const d of days) byDow[new Date(d.date + 'T00:00:00Z').getUTCDay()] += d.contributionCount;
  const dow = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'][byDow.indexOf(Math.max(...byDow))];
  const activeDays = days.filter(d => d.contributionCount).length;
  const months = cal.weeks.map(w => w.contributionDays[0].date);
  return { total: cal.totalContributions, weeks, months, longest, current, dow, activeDays, repos: u.repositories.totalCount };
}

// Header: name, role and a soft halo, like Lumen's start-up screen.
function banner() {
  const W = 880, H = 170;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Wesley Collins Ochieng, full-stack engineer and designer">
<defs>
  <radialGradient id="halo" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffffff" stop-opacity=".16"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
  <linearGradient id="fade" x1="0" x2="1"><stop offset="0" stop-color="${BG}" stop-opacity="0"/><stop offset=".5" stop-color="#ffffff" stop-opacity=".35"/><stop offset="1" stop-color="${BG}" stop-opacity="0"/></linearGradient>
  <clipPath id="r"><rect width="${W}" height="${H}" rx="18"/></clipPath>
</defs>
<style>
  .in{opacity:0;animation:in 1.2s ease-out forwards}.d2{animation-delay:.25s}.d3{animation-delay:.5s}
  @keyframes in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
  .glow{animation:glow 6s ease-in-out infinite;transform-origin:118px 85px}
  @keyframes glow{0%,100%{opacity:.7;transform:scale(1)}50%{opacity:1;transform:scale(1.08)}}
  @media (prefers-reduced-motion: reduce){.in,.glow{animation:none;opacity:1}}
</style>
<g clip-path="url(#r)">
  <rect width="${W}" height="${H}" fill="${BG}"/>
  <circle class="glow" cx="118" cy="85" r="120" fill="url(#halo)"/>
  <rect x="0" y="${H - 1}" width="${W}" height="1" fill="url(#fade)"/>
  <g class="in">
    <circle cx="118" cy="85" r="34" fill="none" stroke="#ffffff" stroke-opacity=".9" stroke-width="2"/>
    <text x="118" y="96" text-anchor="middle" font-family="${FONT}" font-size="30" font-weight="300" fill="${TEXT}">W</text>
  </g>
  <text class="in d2" x="190" y="78" font-family="${FONT}" font-size="34" font-weight="300" fill="${TEXT}">Wesley Collins Ochieng</text>
  <text class="in d3" x="191" y="112" font-family="${FONT}" font-size="17" fill="${DIM}">Full-stack engineer and designer  ·  Kenya</text>
</g>
</svg>`;
}

// Activity: the year in weekly bars, with a few quiet facts beside it.
function activity(s) {
  const W = 880, H = 236, x0 = 300, y0 = 52, cw = 548, ch = 128;
  const n = s.weeks.length, gap = 3, bw = (cw - gap * (n - 1)) / n;
  const max = Math.max(1, ...s.weeks);
  const bars = s.weeks.map((v, i) => {
    const h = v ? Math.max(3, (v / max) * ch) : 2;
    const x = x0 + i * (bw + gap);
    return `<rect class="b" style="animation-delay:${(i * 0.012).toFixed(3)}s" x="${x.toFixed(1)}" y="${(y0 + ch - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(2, bw / 2).toFixed(1)}" fill="${v ? '#ffffff' : LINE}" fill-opacity="${v ? (0.35 + 0.65 * v / max).toFixed(2) : 1}"/>`;
  }).join('');
  const labels = [];
  let last = '';
  s.months.forEach((d, i) => {
    const m = d.slice(0, 7);
    if (m === last) return;
    last = m;
    // Skip a part-month at the very start and the last few weeks, so labels never collide.
    if ((i === 0 && +d.slice(8, 10) > 7) || i > n - 3) return;
    const name = new Date(m + '-01T00:00:00Z').toLocaleString('en', { month: 'short', timeZone: 'UTC' });
    labels.push(`<text x="${(x0 + i * (bw + gap)).toFixed(1)}" y="${y0 + ch + 22}" font-family="${FONT}" font-size="11" fill="${DIM}">${name}</text>`);
  });
  const facts = [
    ['Active days', s.activeDays],
    ['Longest streak', `${s.longest} day${s.longest === 1 ? '' : 's'}`],
    ['Most active on', s.dow],
  ];
  const factRows = facts.map(([k, v], i) => `
    <text x="40" y="${132 + i * 28}" font-family="${FONT}" font-size="13" fill="${DIM}">${esc(k)}</text>
    <text x="252" y="${132 + i * 28}" text-anchor="end" font-family="${FONT}" font-size="13" fill="${TEXT}">${esc(v)}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${s.total} contributions in the last year">
<style>
  .b{transform-box:fill-box;transform-origin:bottom;transform:scaleY(0);animation:grow .9s cubic-bezier(.2,.8,.2,1) forwards}
  @keyframes grow{to{transform:scaleY(1)}}
  @media (prefers-reduced-motion: reduce){.b{animation:none;transform:none}}
</style>
<rect width="${W}" height="${H}" rx="18" fill="${CARD}"/>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="17.5" fill="none" stroke="#ffffff" stroke-opacity=".06"/>
<text x="40" y="52" font-family="${FONT}" font-size="14" fill="${DIM}">Contributions</text>
<text x="38" y="98" font-family="${FONT}" font-size="44" font-weight="300" fill="${TEXT}">${s.total.toLocaleString('en')}</text>
<text x="${40 + String(s.total.toLocaleString('en')).length * 24 + 8}" y="98" font-family="${FONT}" font-size="14" fill="${DIM}">in the last year</text>
${factRows}
${bars}
${labels.join('')}
</svg>`;
}

const data = await load();
writeFileSync(`${outDir}/banner.svg`, banner());
writeFileSync(`${outDir}/activity.svg`, activity(stats(data)));
console.log('wrote', outDir);

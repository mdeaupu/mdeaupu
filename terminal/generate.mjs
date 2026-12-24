import fs from "node:fs";
import path from "node:path";

const ROOT = path.join(process.cwd(), "terminal");
const CARDS_DIR = path.join(ROOT, "cards");
const config = JSON.parse(
  fs.readFileSync(path.join(ROOT, "config.json"), "utf8"),
);
const t = config.theme;

const IGNORED_LANGS = new Set([
  "HTML",
  "CSS",
  "SCSS",
  "Less",
  "Blade",
  "Dockerfile",
  "Makefile",
  "Shell",
  "Batchfile",
  "PowerShell",
  "Procfile",
  "Hack",
  "Twig",
  "Vue",
  "Astro",
]);

const LANG_COLORS = {
  TypeScript: t.blue,
  JavaScript: "#e5c07b",
  Python: t.olive,
  PHP: t.purple,
  Go: "#56b6c2",
  "C++": "#e06c75",
  C: "#e06c75",
  Java: t.orange,
  Rust: t.orange,
};

const escapeXml = (str) =>
  String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");

function loadAvatarDataUri() {
  const candidates = [
    { file: "avatar.png", mime: "image/png" },
    { file: "avatar.jpg", mime: "image/jpeg" },
    { file: "avatar.jpeg", mime: "image/jpeg" },
    { file: "avatar.webp", mime: "image/webp" },
  ];
  for (const c of candidates) {
    const fullPath = path.join(ROOT, c.file);
    if (fs.existsSync(fullPath)) {
      const b64 = fs.readFileSync(fullPath).toString("base64");
      return `data:${c.mime};base64,${b64}`;
    }
  }
  return null;
}

async function fetchTopLanguages(repos, headers) {
  const ownRepos = Array.isArray(repos)
    ? repos.filter((r) => !r.fork && r.languages_url)
    : [];
  const totals = {};

  await Promise.all(
    ownRepos.map(async (repo) => {
      try {
        const res = await fetch(repo.languages_url, { headers });
        if (!res.ok) return;
        const data = await res.json();
        for (const [lang, bytes] of Object.entries(data)) {
          if (IGNORED_LANGS.has(lang)) continue;
          totals[lang] = (totals[lang] || 0) + bytes;
        }
      } catch {}
    }),
  );

  const totalBytes = Object.values(totals).reduce((a, b) => a + b, 0);
  if (totalBytes === 0) return [];

  return Object.entries(totals)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, bytes]) => ({
      name,
      percent: ((bytes / totalBytes) * 100).toFixed(1),
      color: LANG_COLORS[name] || t.cream,
    }));
}

async function fetchAllData() {
  const token = process.env.GITHUB_TOKEN;
  const headers = { "User-Agent": "mdeaupu-terminal-bot" };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const reposRes = await fetch(
    `https://api.github.com/users/${config.username}/repos?per_page=100`,
    { headers },
  );
  const repos = await reposRes.json();
  const languages = await fetchTopLanguages(repos, headers);

  return {
    updatedAt: new Date().toISOString().split("T")[0],
    languages,
  };
}

function baseStyle() {
  return `
    .bg { fill: ${t.bg}; }
    .bar { fill: ${t.bar}; }
    .border { stroke: ${t.border}; stroke-width: 1.5; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 13.5px; }
    .title { fill: ${t.cream}; font-weight: 700; font-size: 13px; }
    .prompt { fill: ${t.olive}; font-weight: 700; }
    .key { fill: ${t.orange}; font-weight: 700; }
    .val { fill: ${t.cream}; }
    .muted { fill: ${t.muted}; font-size: 12px; }
    .blue { fill: ${t.blue}; }
    .olive { fill: ${t.olive}; }
    .purple { fill: ${t.purple}; }
    .orange { fill: ${t.orange}; }
    .cream { fill: ${t.cream}; }
    .cursor { animation: blink 1.1s steps(1, end) infinite; }
    @keyframes blink {
      0%, 49% { opacity: 1; }
      50%, 100% { opacity: 0; }
    }
  `;
}

function buildHeroSVG({ languages, updatedAt }) {
  const avatarUri = loadAvatarDataUri();
  const nowBuilding =
    config.nowBuilding ||
    "mishel — AI coding agent CLI w/ Docker sandbox & diff approval";
  const hasLangs = languages.length > 0;
  const height = hasLangs ? 378 : 300;

  const leftPanel = avatarUri
    ? `
  <g transform="translate(38, 60)">
    <clipPath id="avatar-clip">
      <rect x="0" y="0" width="168" height="168" rx="10"/>
    </clipPath>
    <rect x="-1" y="-1" width="170" height="170" rx="11" fill="${t.bar}" stroke="${t.border}" stroke-width="1.5"/>
    <image href="${avatarUri}" x="0" y="0" width="168" height="168" clip-path="url(#avatar-clip)" preserveAspectRatio="xMidYMid slice"/>
    <text x="84" y="190" text-anchor="middle" class="mono olive" style="font-size:11.5px;">● [OPEN TO WORK]</text>
  </g>`
    : `
  <g transform="translate(38, 60)">
    <rect x="0" y="0" width="184" height="160" rx="8" fill="#16181c" stroke="${t.blue}" stroke-width="1.5"/>
    <line x1="0" y1="24" x2="184" y2="24" stroke="${t.blue}" stroke-width="1" stroke-opacity="0.45"/>
    <circle cx="14" cy="12" r="3" fill="${t.blue}" opacity="0.8"/>
    <circle cx="25" cy="12" r="3" fill="${t.olive}" opacity="0.8"/>
    <text x="172" y="16" text-anchor="end" class="mono muted" style="font-size:10px;">sh</text>

    <text x="16" y="54" class="mono blue" style="font-size:13px;font-weight:700;">&gt; ${escapeXml(config.username)}<tspan class="cursor">_</tspan></text>
    <text x="16" y="84" class="mono val" style="font-size:12px;">First, solve</text>
    <text x="16" y="106" class="mono val" style="font-size:12px;">the problem.</text>
    <text x="16" y="130" class="mono olive" style="font-size:12px;font-weight:700;">Then, code.</text>

    <text x="92" y="186" text-anchor="middle" class="mono olive" style="font-size:11.5px;">● [OPEN TO WORK]</text>
  </g>`;

  const fields = [
    { key: "Environment", val: config.env },
    { key: "Focus", val: config.focus },
    { key: "Core Stack", val: config.coreStack },
    { key: "Exploring", val: config.exploring },
    { key: "Status", val: config.status },
  ];

  const fieldRows = fields
    .map((f, i) => {
      const y = 44 + i * 24;
      return `
    <text y="${y}" class="mono">
      <tspan x="0" class="key">${escapeXml(f.key)}</tspan>
      <tspan x="108" class="muted">:</tspan>
      <tspan x="122" class="val">${escapeXml(f.val)}</tspan>
    </text>`;
    })
    .join("");

  let langSection = "";
  if (hasLangs) {
    const barWidth = 744;
    let currentX = 0;
    const segments = languages
      .map((l) => {
        const w = Math.max((parseFloat(l.percent) / 100) * barWidth, 4);
        const rect = `<rect x="${currentX.toFixed(1)}" y="0" width="${w.toFixed(1)}" height="8" fill="${l.color}"/>`;
        currentX += w;
        return rect;
      })
      .join("");

    const legend = languages
      .map((l, i) => {
        const lx = i * 148;
        return `
        <g transform="translate(${lx}, 26)">
          <circle cx="5" cy="-4" r="4" fill="${l.color}"/>
          <text x="14" y="0" class="mono" style="font-size:12px;">
            <tspan class="val" font-weight="700">${escapeXml(l.name)}</tspan>
            <tspan class="muted"> ${escapeXml(l.percent)}%</tspan>
          </text>
        </g>`;
      })
      .join("");

    langSection = `
  <line x1="38" y1="298" x2="782" y2="298" stroke="${t.border}" stroke-width="1"/>
  <g transform="translate(38, 326)">
    <text y="-8" class="mono muted" style="font-size:10.5px;">TOP LANGUAGES</text>
    <text x="${barWidth}" y="-8" text-anchor="end" class="mono muted" style="font-size:10.5px;">last sync: ${escapeXml(updatedAt)}</text>
    <clipPath id="lang-clip">
      <rect x="0" y="0" width="${barWidth}" height="8" rx="4"/>
    </clipPath>
    <rect x="0" y="0" width="${barWidth}" height="8" rx="4" fill="${t.bar}"/>
    <g clip-path="url(#lang-clip)">${segments}</g>
    ${legend}
  </g>`;
  }

  return `<svg width="820" height="${height}" viewBox="0 0 820 ${height}" fill="none" xmlns="http://www.w3.org/2000/svg">
  <style>${baseStyle()}</style>
  <rect x="1" y="1" width="818" height="${height - 2}" rx="10" class="bg border"/>
  <path d="M1 11C1 5.477 5.477 1 11 1H809C814.523 1 819 5.477 819 11V34H1V11Z" class="bar"/>
  <line x1="1" y1="34" x2="819" y2="34" stroke="${t.border}" stroke-width="1"/>
  <circle cx="20" cy="17.5" r="5" fill="#e06c75"/>
  <circle cx="38" cy="17.5" r="5" fill="#e5c07b"/>
  <circle cx="56" cy="17.5" r="5" fill="${t.olive}"/>
  <text x="410" y="22" text-anchor="middle" class="mono title">profile.sh</text>

  ${leftPanel}

  <g transform="translate(262, 68)" class="mono">
    <text y="0"><tspan class="prompt">${escapeXml(config.username)}</tspan><tspan class="val">@</tspan><tspan class="blue">dev</tspan></text>
    <line x1="0" y1="12" x2="520" y2="12" stroke="${t.border}" stroke-width="1"/>
    ${fieldRows}

    <g transform="translate(0, 162)">
      <rect x="0" y="0" width="24" height="12" rx="3" class="blue"/>
      <rect x="32" y="0" width="24" height="12" rx="3" class="olive"/>
      <rect x="64" y="0" width="24" height="12" rx="3" class="purple"/>
      <rect x="96" y="0" width="24" height="12" rx="3" class="orange"/>
      <rect x="128" y="0" width="24" height="12" rx="3" class="cream"/>
    </g>
  </g>

  <line x1="38" y1="262" x2="782" y2="262" stroke="${t.border}" stroke-width="1"/>
  <text x="38" y="283" class="mono" style="font-size:12px;">
    <tspan class="olive" font-weight="700">NOW BUILDING</tspan>
    <tspan class="muted">  &gt;  </tspan>
    <tspan class="val">${escapeXml(nowBuilding)}</tspan>
  </text>
  ${langSection}
</svg>`;
}

fs.mkdirSync(CARDS_DIR, { recursive: true });
const data = await fetchAllData();
fs.writeFileSync(
  path.join(CARDS_DIR, "terminal.svg"),
  buildHeroSVG(data),
  "utf8",
);
console.log("Terminal card generated:", data);

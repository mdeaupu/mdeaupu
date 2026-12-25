import fs from "node:fs";
import path from "node:path";

const ROOT = path.join(process.cwd(), "terminal");
const CARDS_DIR = path.join(ROOT, "cards");
const config = JSON.parse(
  fs.readFileSync(path.join(ROOT, "config.json"), "utf8"),
);
const t = config.theme;

const ALLOWED_LANGS = config.languages
  .split("·")
  .map((s) => s.trim())
  .filter(Boolean);
const ALLOWED_SET = new Set(ALLOWED_LANGS);

const LANG_COLORS = {
  TypeScript: t.blue,
  Python: t.olive,
  PHP: t.purple,
  Go: "#56b6c2",
  "C++": "#e06c75",
};

const escapeXml = (str) =>
  String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");

function formatWibDate(value) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));
  const get = (type) => parts.find((p) => p.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function getLatestPushIso(repos) {
  const profileRepo = config.username.toLowerCase();
  let latestMs = -Infinity;
  let latestIso = null;
  for (const r of Array.isArray(repos) ? repos : []) {
    if (r.fork || r.name?.toLowerCase() === profileRepo || !r.pushed_at) {
      continue;
    }
    const ms = Date.parse(r.pushed_at);
    if (Number.isFinite(ms) && ms > latestMs) {
      latestMs = ms;
      latestIso = r.pushed_at;
    }
  }
  return latestIso;
}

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
      const res = await fetch(repo.languages_url, { headers });
      if (!res.ok) {
        throw new Error(
          `Failed to fetch languages for ${repo.name}: ${res.status} ${res.statusText}`,
        );
      }
      const data = await res.json();
      for (const [lang, bytes] of Object.entries(data)) {
        if (!ALLOWED_SET.has(lang) || bytes <= 0) continue;
        totals[lang] = (totals[lang] || 0) + bytes;
      }
    }),
  );

  const totalBytes = Object.values(totals).reduce((a, b) => a + b, 0);
  if (totalBytes === 0) return [];

  return Object.entries(totals)
    .sort((a, b) => b[1] - a[1])
    .slice(0, ALLOWED_LANGS.length)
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
    `https://api.github.com/users/${config.username}/repos?per_page=100&sort=pushed&direction=desc`,
    { headers },
  );
  if (!reposRes.ok) {
    throw new Error(
      `GitHub API error: ${reposRes.status} ${reposRes.statusText}`,
    );
  }
  const repos = await reposRes.json();
  const languages = await fetchTopLanguages(repos, headers);

  return {
    latestPushIso: getLatestPushIso(repos),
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
    .pulse { animation: pulse 2.2s ease-in-out infinite; }
    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.35; }
    }
  `;
}

function buildHeroSVG({ languages, updatedAt, latestPushIso }) {
  const avatarUri = loadAvatarDataUri();
  const nowBuilding =
    config.nowBuilding ||
    "mishel — AI coding agent CLI w/ Docker sandbox & diff approval";
  const hasLangs = languages.length > 0;
  const footerDividerY = hasLangs ? 328 : 256;
  const nowBuildingY = hasLangs ? 354 : 282;
  const height = hasLangs ? 380 : 308;

  const leftPanel = avatarUri
    ? `
  <g transform="translate(38, 59)">
    <clipPath id="avatar-clip">
      <rect x="0" y="0" width="168" height="168" rx="10"/>
    </clipPath>
    <rect x="-1" y="-1" width="170" height="170" rx="11" fill="${t.bar}" stroke="${t.border}" stroke-width="1.5"/>
    <image href="${avatarUri}" x="0" y="0" width="168" height="168" clip-path="url(#avatar-clip)" preserveAspectRatio="xMidYMid slice"/>
  </g>`
    : `
  <g transform="translate(38, 63)">
    <rect x="0" y="0" width="184" height="160" rx="8" fill="#16181c" stroke="${t.blue}" stroke-width="1.5"/>
    <line x1="0" y1="24" x2="184" y2="24" stroke="${t.blue}" stroke-width="1" stroke-opacity="0.45"/>
    <circle cx="14" cy="12" r="3" fill="${t.blue}" opacity="0.8"/>
    <circle cx="25" cy="12" r="3" fill="${t.olive}" opacity="0.8"/>
    <text x="172" y="16" text-anchor="end" class="mono muted" style="font-size:10px;">sh</text>

    <text x="16" y="54" class="mono blue" style="font-size:13px;font-weight:700;">&gt; ${escapeXml(config.username)}<tspan class="cursor">_</tspan></text>
    <text x="16" y="84" class="mono val" style="font-size:12px;">Talk is cheap.</text>
    <text x="16" y="106" class="mono val" style="font-size:12px;">Show me</text>
    <text x="16" y="130" class="mono olive" style="font-size:12px;font-weight:700;">the code.</text>
  </g>`;

  const orderedLanguages = hasLangs
    ? [
        ...languages.map((l) => l.name),
        ...ALLOWED_LANGS.filter(
          (name) => !languages.some((l) => l.name === name),
        ),
      ].join(" · ")
    : config.languages;

  const fields = [
    { key: "OS", val: config.os },
    { key: "Focus", val: config.focus },
    { key: "Languages", val: orderedLanguages },
    { key: "Status", val: config.status },
  ];

  const fieldRows = fields
    .map((f, i) => {
      const y = 44 + i * 26;
      return `
    <text y="${y}" class="mono">
      <tspan x="0" class="key">${escapeXml(f.key)}</tspan>
      <tspan x="90" class="muted">:</tspan>
      <tspan x="104" class="val">${escapeXml(f.val)}</tspan>
    </text>`;
    })
    .join("");

  const swatchColors = hasLangs
    ? languages.map((l) => l.color)
    : [t.blue, t.olive, t.purple, t.orange, t.cream];

  const swatches = swatchColors
    .map(
      (color, i) =>
        `<rect x="${i * 32}" y="0" width="24" height="12" rx="3" fill="${color}"/>`,
    )
    .join("\n      ");

  let langSection = "";
  if (hasLangs) {
    const barWidth = 744;
    const rawWidths = languages.map((l) =>
      Math.max((parseFloat(l.percent) / 100) * barWidth, 4),
    );
    const overflow = rawWidths.reduce((a, b) => a + b, 0) - barWidth;
    if (overflow > 0 && rawWidths.length > 0) {
      rawWidths[0] = Math.max(rawWidths[0] - overflow, 4);
    }
    let currentX = 0;
    const segments = languages
      .map((l, i) => {
        const w = rawWidths[i];
        const rect = `<rect x="${currentX.toFixed(1)}" y="0" width="${w.toFixed(1)}" height="8" fill="${l.color}"/>`;
        currentX += w;
        return rect;
      })
      .join("");

    let legendX = 0;
    const itemWidths = languages.map(
      (l) => 14 + (l.name.length + 1 + l.percent.length + 1) * 7.2,
    );
    const totalLegendWidth = itemWidths.reduce((a, b) => a + b, 0);
    const legendGap =
      languages.length > 1
        ? Math.max((barWidth - totalLegendWidth) / (languages.length - 1), 16)
        : 0;

    const legend = languages
      .map((l, i) => {
        const lx = legendX;
        legendX += itemWidths[i] + legendGap;
        return `
        <g transform="translate(${lx.toFixed(1)}, 26)">
          <circle cx="5" cy="-4" r="4" fill="${l.color}"/>
          <text x="14" y="0" class="mono" style="font-size:12px;">
            <tspan class="val" font-weight="700">${escapeXml(l.name)}</tspan>
            <tspan class="muted"> ${escapeXml(l.percent)}%</tspan>
          </text>
        </g>`;
      })
      .join("");

    langSection = `
  <line x1="38" y1="256" x2="782" y2="256" stroke="${t.border}" stroke-width="1"/>
  <g transform="translate(38, 280)">
    <clipPath id="lang-clip">
      <rect x="0" y="0" width="${barWidth}" height="8" rx="4"/>
    </clipPath>
    <rect x="0" y="0" width="${barWidth}" height="8" rx="4" fill="${t.bar}"/>
    <g clip-path="url(#lang-clip)">${segments}</g>
    ${legend}
  </g>`;
  }

  return `<svg width="820" height="${height}" viewBox="0 0 820 ${height}" fill="none" xmlns="http://www.w3.org/2000/svg">
  <!-- latest-push: ${escapeXml(latestPushIso || "")} -->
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
    <text y="0" class="olive" style="font-size:11.5px;"><tspan class="pulse">●</tspan> [OPEN TO WORK]</text>
    <text x="520" y="0" text-anchor="end" class="muted" style="font-size:10.5px;">last sync: ${escapeXml(updatedAt)}</text>
    <line x1="0" y1="14" x2="520" y2="14" stroke="${t.border}" stroke-width="1"/>
    ${fieldRows}

    <g transform="translate(0, 146)">
      ${swatches}
    </g>
  </g>

  ${langSection}

  <line x1="38" y1="${footerDividerY}" x2="782" y2="${footerDividerY}" stroke="${t.border}" stroke-width="1"/>
  <text x="38" y="${nowBuildingY}" class="mono" style="font-size:12px;">
    <tspan class="olive" font-weight="700">NOW BUILDING</tspan>
    <tspan class="muted">  &gt;  </tspan>
    <tspan class="val">${escapeXml(nowBuilding)}</tspan>
  </text>
</svg>`;
}

const outputPath = path.join(CARDS_DIR, "terminal.svg");
const normalizeForCompare = (s) =>
  s
    .replace(/\r\n/g, "\n")
    .replace(/last sync: \d{4}-\d{2}-\d{2}/g, "last sync: YYYY-MM-DD");

fs.mkdirSync(CARDS_DIR, { recursive: true });
const prevSvg = fs.existsSync(outputPath)
  ? fs.readFileSync(outputPath, "utf8")
  : "";
const data = await fetchAllData();

if (data.languages.length === 0 && prevSvg) {
  console.log(
    "Skip update: language data kosong, mempertahankan terminal.svg lama.",
  );
} else {
  const prevSync = prevSvg.match(/last sync: (\d{4}-\d{2}-\d{2})/)?.[1];
  const todayWib = formatWibDate(Date.now());
  const probeSvg = buildHeroSVG({
    ...data,
    updatedAt: prevSync || todayWib,
  });

  if (
    prevSvg &&
    normalizeForCompare(prevSvg) === normalizeForCompare(probeSvg)
  ) {
    console.log("No changes — terminal.svg not overwritten.");
  } else {
    const nextSvg = buildHeroSVG({ ...data, updatedAt: todayWib });
    fs.writeFileSync(outputPath, nextSvg, "utf8");
    console.log("Terminal card generated:", { ...data, updatedAt: todayWib });
  }
}

// Génère activite.svg : contributions des 31 derniers jours, en courbe.
// Usage : GITHUB_TOKEN=... node .github/scripts/activite.mjs [fichier-sortie]
import { writeFileSync } from "node:fs";

const USER = "NicolasLambard";
const JOURS = 31;
const SORTIE = process.argv[2] || "activite.svg";
const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error("GITHUB_TOKEN manquant");

const fin = new Date();
const debut = new Date(fin.getTime() - (JOURS + 1) * 86400000);
const query = `query($login:String!,$from:DateTime!,$to:DateTime!){
  user(login:$login){contributionsCollection(from:$from,to:$to){
    contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}`;

const rep = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "profil-activite" },
  body: JSON.stringify({ query, variables: { login: USER, from: debut.toISOString(), to: fin.toISOString() } }),
});
const json = await rep.json();
if (!rep.ok || json.errors) throw new Error(JSON.stringify(json.errors || json));

const jours = json.data.user.contributionsCollection.contributionCalendar.weeks
  .flatMap((w) => w.contributionDays)
  .sort((a, b) => a.date.localeCompare(b.date))
  .slice(-JOURS);

// Géométrie
const W = 1200, H = 420;
const g = { x: 70, y: 70, w: W - 70 - 40, h: H - 70 - 60 };
const max = Math.max(...jours.map((j) => j.contributionCount), 1);
const pas = max <= 5 ? 1 : Math.pow(10, Math.floor(Math.log10(max / 3)));
const cran = [1, 2, 3, 5, 10].map((m) => m * pas).find((c) => max / c <= 4) || pas * 10;
const haut = Math.ceil(max / cran) * cran;

const px = (i) => g.x + (i * g.w) / (jours.length - 1);
const py = (v) => g.y + g.h - (v / haut) * g.h;
const pts = jours.map((j, i) => [px(i), py(j.contributionCount)]);
const r = (n) => Math.round(n * 10) / 10;

const ligne = pts.map(([x, y], i) => `${i ? "L" : "M"}${r(x)},${r(y)}`).join(" ");
const aire = `${ligne} L${r(px(jours.length - 1))},${g.y + g.h} L${g.x},${g.y + g.h} Z`;

let grille = "";
for (let v = 0; v <= haut; v += cran) {
  const y = r(py(v));
  grille += `<line x1="${g.x}" x2="${g.x + g.w}" y1="${y}" y2="${y}" stroke="#30363D" stroke-dasharray="4 6"/>`;
  grille += `<text x="${g.x - 14}" y="${y + 4}" text-anchor="end" class="axe">${v}</text>`;
}

let abscisses = "";
jours.forEach((j, i) => {
  if (i % 3 !== 0 && i !== jours.length - 1) return;
  abscisses += `<text x="${r(px(i))}" y="${g.y + g.h + 26}" text-anchor="middle" class="axe">${Number(j.date.slice(8))}</text>`;
});

const points = pts
  .map(([x, y], i) => `<circle cx="${r(x)}" cy="${r(y)}" r="3.5" fill="#F0F6FC"><title>${jours[i].date} : ${jours[i].contributionCount}</title></circle>`)
  .join("");

const total = jours.reduce((s, j) => s + j.contributionCount, 0);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Contributions des ${JOURS} derniers jours">
<style>
  text{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans",Helvetica,Arial,sans-serif}
  .titre{fill:#F0F6FC;font-size:20px;font-weight:600}
  .sous{fill:#9198A1;font-size:14px}
  .axe{fill:#9198A1;font-size:12px}
</style>
<defs>
  <linearGradient id="aire" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#3FB950" stop-opacity=".35"/>
    <stop offset="1" stop-color="#3FB950" stop-opacity="0"/>
  </linearGradient>
</defs>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="10" fill="#0D1117" stroke="#30363D"/>
<text x="${W / 2}" y="38" text-anchor="middle" class="titre">Contributions des ${JOURS} derniers jours</text>
<text x="${W - 40}" y="38" text-anchor="end" class="sous">${total} au total</text>
${grille}
<path d="${aire}" fill="url(#aire)"/>
<path d="${ligne}" fill="none" stroke="#3FB950" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
${points}
${abscisses}
</svg>
`;

writeFileSync(SORTIE, svg);
console.log(`${SORTIE} : ${jours.length} jours, ${total} contributions, max ${max}`);

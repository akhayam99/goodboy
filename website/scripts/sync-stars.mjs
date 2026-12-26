import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const FILE = fileURLToPath(new URL('../src/data/repoStars.json', import.meta.url));
const REPO_API = 'https://api.github.com/repos/akhayam99/goodboy';

const response = await fetch(REPO_API, { headers: { Accept: 'application/vnd.github+json' } });
const payload = response.ok ? await response.json() : null;
const stars = payload?.stargazers_count;
if (!Number.isInteger(stars)) {
  throw new Error(`GitHub gave no star count, status ${response.status}`);
}
writeFileSync(FILE, `{ "stars": ${stars} }\n`);
console.log(`stars ok: ${stars}`);

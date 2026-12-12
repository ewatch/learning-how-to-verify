// Compares the license of every GitHub-hosted tool with what GitHub reports.
// Usage: node scripts/check-licenses.ts   (uses GH_TOKEN / GITHUB_TOKEN, or `gh auth token`)
import { execFileSync } from 'node:child_process';
import { TOOLS } from '../src/data/tools.ts';

function resolveToken(): string | undefined {
  const envToken = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  if (envToken) return envToken;
  try { return execFileSync('gh', ['auth', 'token'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || undefined; }
  catch { return undefined; }
}

const token = resolveToken();
const headers: Record<string, string> = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'learning-how-to-verify',
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
};

const repos = new Set<string>();
for (const tool of TOOLS) {
  const m = tool.repo.match(/^https:\/\/github\.com\/([^/]+\/[^/]+)$/);
  if (m) repos.add(m[1]);
}

async function fetchRepoStatus(repo: string): Promise<string> {
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}`, { headers });
    if (!res.ok) return 'NOT-FOUND';
    const data = await res.json() as { license?: { spdx_id?: string | null } | null; archived?: boolean; full_name?: string };
    const spdx = data.license?.spdx_id ?? 'NONE';
    const archived = data.archived === true;
    const full = data.full_name ?? repo;
    return spdx + (archived ? ' ARCHIVED' : '') + (full.toLowerCase() !== repo.toLowerCase() ? ` MOVED:${full}` : '');
  } catch {
    return 'NOT-FOUND';
  }
}

const seen = new Map<string, string>();
const queue = [...repos];
const CONCURRENCY = 16;
await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
  while (queue.length > 0) {
    const repo = queue.shift()!;
    seen.set(repo, await fetchRepoStatus(repo));
  }
}));

let bad = 0;
for (const tool of TOOLS) {
  const m = tool.repo.match(/^https:\/\/github\.com\/([^/]+\/[^/]+)$/);
  if (!m) { console.log(`skip  ${tool.id} (${tool.repo})`); continue; }
  const actual = seen.get(m[1]) ?? 'NOT-FOUND';
  if (actual === 'NOASSERTION') { console.log(`manual ${tool.id.padEnd(19)} data=${tool.license} (GitHub cannot classify; checked by hand)`); continue; }
  if (actual !== tool.license) { bad++; console.log(`DIFF  ${tool.id.padEnd(20)} data=${tool.license.padEnd(14)} github=${actual}`); }
}
console.log(bad ? `\n${bad} mismatches` : 'all licenses match');
process.exit(bad ? 1 : 0);

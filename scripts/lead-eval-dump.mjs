import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const CORE_DIR = resolve(import.meta.dirname, '..', 'packages', 'core');
const EVAL_DIR = '/src/auto/leadEval';
const VITEST_NODE_ENTRY = 'vitest/node';

export const hashOf = ({ system, message }) =>
  createHash('sha256').update(`${system}\n${message}`).digest('hex');

const dumpCases = async ({ outDir }) => {
  const require = createRequire(join(CORE_DIR, 'package.json'));
  const { createViteServer } = await import(pathToFileURL(require.resolve(VITEST_NODE_ENTRY)).href);
  const server = await createViteServer({
    root: CORE_DIR,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  try {
    const { LEAD_EVAL_CASES } = await server.ssrLoadModule(`${EVAL_DIR}/leadEvalScenarios.ts`);
    const { leadEvalPromptOf } = await server.ssrLoadModule(`${EVAL_DIR}/leadEvalPromptOf.ts`);
    mkdirSync(outDir, { recursive: true });
    for (const { key, scenario, level } of LEAD_EVAL_CASES) {
      const prompt = leadEvalPromptOf({ scenario, level });
      writeFileSync(join(outDir, `${key}.system.txt`), prompt.system);
      writeFileSync(join(outDir, `${key}.message.txt`), prompt.message);
      writeFileSync(join(outDir, `${key}.sha256`), `${hashOf(prompt)}\n`);
    }
    return LEAD_EVAL_CASES.length;
  } finally {
    await server.close();
  }
};

if (process.argv[1] === import.meta.filename) {
  const target = process.argv[2];
  if (target === undefined || target === '') {
    console.error('usage: node scripts/lead-eval-dump.mjs <output directory>');
    process.exit(1);
  }
  const written = await dumpCases({ outDir: resolve(target) });
  console.log(`lead eval dump: ${written} cases written to ${resolve(target)}`);
}

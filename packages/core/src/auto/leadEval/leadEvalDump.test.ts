import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { leadEvalPromptOf } from './leadEvalPromptOf';
import { LEAD_EVAL_CASES } from './leadEvalScenarios';

const dumpDir = process.env['LEAD_EVAL_DUMP'];

it.skipIf(dumpDir === undefined || dumpDir === '')(
  'writes the system text, the message and the hash of every case to LEAD_EVAL_DUMP',
  () => {
    const dir = dumpDir ?? '';
    mkdirSync(dir, { recursive: true });
    for (const { key, scenario, level } of LEAD_EVAL_CASES) {
      const prompt = leadEvalPromptOf({ scenario, level });
      writeFileSync(join(dir, `${key}.system.txt`), prompt.system);
      writeFileSync(join(dir, `${key}.message.txt`), prompt.message);
      writeFileSync(
        join(dir, `${key}.sha256`),
        `${createHash('sha256').update(`${prompt.system}\n${prompt.message}`).digest('hex')}\n`,
      );
    }
  },
);

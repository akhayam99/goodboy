// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useCommandReading } from '../hooks/useCommandReading';
import { requestToReadOf } from './requestToReadOf';

type Request = Readonly<{ toolName: string; input: unknown; isKept?: boolean }>;

type CodeParams = {
  readonly count: number;
  readonly word: string;
};

const codeOf = ({ count, word }: CodeParams): string =>
  Array.from(
    { length: count },
    (_, index) => `  const ${word}${index} = roundUp({ value: rows[${index}], unit: 'cent' });`,
  ).join('\n');

const shell = (command: string): Request => ({ toolName: 'Bash', input: { command } });

type EditParams = {
  readonly removed: number;
  readonly added: number;
  readonly path?: string;
  readonly isKept?: boolean;
};

const edit = ({ removed, added, path = 'src/refund.ts', isKept = true }: EditParams): Request => ({
  toolName: 'Edit',
  input: {
    file_path: path,
    old_string: codeOf({ count: removed, word: 'old' }),
    new_string: codeOf({ count: added, word: 'next' }),
  },
  isKept,
});

const write = ({ added, path = 'src/credit.ts', isKept = true }: Omit<EditParams, 'removed'>) => ({
  toolName: 'Write',
  input: { file_path: path, content: codeOf({ count: added, word: 'row' }) },
  isKept,
});

const DAY: ReadonlyArray<Request> = [
  shell('pnpm install --frozen-lockfile'),
  shell('git status --short'),
  shell('pnpm --filter @harborline/ledger-core test -- --run refund'),
  shell('git switch -c hl/refund-rounding'),
  shell('pnpm test 2>/dev/null | tail -20'),
  shell('rm -rf dist && pnpm build'),
  shell('git add src/refund.ts && git commit -m "fix: round a refund up"'),
  shell('git push -u origin hl/refund-rounding'),
  shell('gh pr view 412 --json title,state,mergeable'),
  shell('curl -s https://api.acme.test/v1/rates?day=2026-11-30 -o /tmp/rates.json'),
  shell(
    `sqlite3 ledger.db "select merchant_id, count(*) from credits where amount_cents >= 100 group by merchant_id"`,
  ),
  shell(`cat <<'EOF' > notes.md\n# Refunds\n\n- round up\n- one test per currency\nEOF`),
  shell(
    `git commit -F - <<'EOF'\nfix: round a refund up\n\nThe total and the rows did not agree.\n\nRefs #412\nEOF`,
  ),
  shell('docker compose up -d postgres && sleep 3 && pnpm db:migrate'),
  shell(
    `python3 - <<'PY'\n${Array.from({ length: 22 }, (_, index) => `rows.append(${index})`).join('\n')}\nPY`,
  ),
  edit({ removed: 1, added: 1 }),
  edit({ removed: 1, added: 2 }),
  edit({ removed: 2, added: 3 }),
  edit({ removed: 4, added: 4 }),
  edit({ removed: 3, added: 8 }),
  edit({ removed: 0, added: 6 }),
  edit({ removed: 12, added: 0 }),
  edit({ removed: 15, added: 15 }),
  edit({ removed: 9, added: 21 }),
  edit({ removed: 30, added: 34 }),
  edit({ removed: 1, added: 1, path: '.env.local', isKept: false }),
  write({ added: 18 }),
  write({ added: 35 }),
  write({ added: 90 }),
  write({ added: 30, path: '/work/acme/notes/plan.md', isKept: false }),
  { toolName: 'WebFetch', input: { url: 'https://acme.test/docs/refunds', prompt: 'The rule' } },
  { toolName: 'WebSearch', input: { query: 'bankers rounding cents' } },
  { toolName: 'mcp__tracker__get_issue', input: { id: 'HL-412' } },
  {
    toolName: 'mcp__tracker__save_comment',
    input: {
      issueId: 'HL-412',
      body: 'The refund rounds up now. The test covers three currencies.',
    },
  },
  { toolName: 'Grep', input: { pattern: 'roundUp', path: '/work/acme/notify-relay/src' } },
  { toolName: 'Read', input: { file_path: '/work/acme/notify-relay/README.md' } },
];

const isReadTwice = ({ toolName, input, isKept = false }: Request): boolean => {
  const request = requestToReadOf({ toolName, input });
  const { result } = renderHook(() =>
    useCommandReading({ id: 'tool-1', request, place: null, isChangeKept: isKept }),
  );
  return !result.current.isWhole;
};

describe('the requests of a normal day', () => {
  it('need a second press only for the few a person must read whole', () => {
    const twice = DAY.filter(isReadTwice);
    expect([twice.length, DAY.length]).toEqual([2, 36]);
  });
});

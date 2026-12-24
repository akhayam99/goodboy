// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { CarryOutcome } from './carryOutcome';
import { setupCopyLineOf } from './setupCopyLineOf';

const LABEL = 'payments-api/retry-webhook';

type OutcomeParams = {
  readonly path: string;
  readonly status: CarryOutcome['status'];
};

const outcomeOf = ({ path, status }: OutcomeParams): CarryOutcome => ({
  path,
  status,
  isSecret: true,
  keptOut: [],
});

describe('setupCopyLineOf', () => {
  it('names what was copied and counts what was already there', () => {
    expect(
      setupCopyLineOf({
        label: LABEL,
        outcomes: [
          outcomeOf({ path: '.env.local', status: 'copied' }),
          outcomeOf({ path: '.env', status: 'skipped-exists' }),
        ],
      }),
    ).toBe('Copied .env.local into payments-api/retry-webhook. 1 file was already there.');
  });

  it('names a secret that stayed behind inside a copied folder', () => {
    expect(
      setupCopyLineOf({
        label: LABEL,
        outcomes: [
          { ...outcomeOf({ path: 'config', status: 'copied' }), keptOut: ['config/.env'] },
        ],
      }),
    ).toBe(
      'Copied config into payments-api/retry-webhook. Left out, can hold a secret: config/.env.',
    );
  });

  it('shortens a long list of names', () => {
    expect(
      setupCopyLineOf({
        label: LABEL,
        outcomes: ['.env', '.env.local', '.env.test', 'config/local.json'].map((path) =>
          outcomeOf({ path, status: 'copied' }),
        ),
      }),
    ).toBe('Copied .env, .env.local, and 2 more into payments-api/retry-webhook.');
  });

  it('says nothing was copied and why, for every reason', () => {
    expect(
      setupCopyLineOf({
        label: LABEL,
        outcomes: [
          outcomeOf({ path: 'a', status: 'skipped-exists' }),
          outcomeOf({ path: 'b', status: 'skipped-exists' }),
          outcomeOf({ path: 'c', status: 'skipped-missing' }),
          outcomeOf({ path: 'd', status: 'skipped-not-ignored' }),
          outcomeOf({ path: 'e', status: 'skipped-large' }),
          outcomeOf({ path: 'f', status: 'skipped-unsafe' }),
        ],
      }),
    ).toBe(
      'Nothing was copied into payments-api/retry-webhook. 2 files were already there. Not in the main checkout: c. Not ignored by git: d. Too large to copy: e. Not safe to copy: f.',
    );
  });
});

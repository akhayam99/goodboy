import { describe, expect, it } from 'vitest';
import { kindOf, type FileKind } from './fileKind';

type Layout = Readonly<{
  name: string;
  rows: ReadonlyArray<readonly [string, FileKind]>;
}>;

const LAYOUTS: ReadonlyArray<Layout> = [
  {
    name: 'a TypeScript monorepo',
    rows: [
      ['packages/ledger-core/src/invoice.ts', 'code'],
      ['apps/web/src/App.tsx', 'code'],
      ['packages/ledger-core/src/invoice.test.ts', 'tests'],
      ['apps/web/src/__tests__/App.tsx', 'tests'],
      ['apps/web/e2e/login.spec.ts', 'tests'],
      ['packages/ledger-core/__snapshots__/invoice.snap', 'tests'],
      ['vitest.config.ts', 'tests'],
      ['docs/architecture.md', 'docs'],
      ['README.md', 'docs'],
      ['CHANGELOG.md', 'docs'],
      ['package.json', 'config'],
      ['pnpm-lock.yaml', 'config'],
      ['tsconfig.json', 'config'],
      ['.github/workflows/ci.yml', 'config'],
      ['.eslintrc.cjs', 'config'],
    ],
  },
  {
    name: 'a Python service',
    rows: [
      ['notify_relay/sender.py', 'code'],
      ['tests/test_sender.py', 'tests'],
      ['notify_relay/sender_test.py', 'tests'],
      ['conftest.py', 'tests'],
      ['pytest.ini', 'tests'],
      ['docs/usage.rst', 'docs'],
      ['README.rst', 'docs'],
      ['requirements.txt', 'config'],
      ['pyproject.toml', 'config'],
      ['setup.cfg', 'config'],
    ],
  },
  {
    name: 'a Rust workspace',
    rows: [
      ['crates/payments-api/src/lib.rs', 'code'],
      ['crates/payments-api/src/charge/tests.rs', 'tests'],
      ['crates/payments-api/tests/charge.rs', 'tests'],
      ['crates/payments-api/benches/charge.rs', 'code'],
      ['crates/payments-api/README.md', 'docs'],
      ['Cargo.toml', 'config'],
      ['Cargo.lock', 'config'],
      ['rustfmt.toml', 'config'],
    ],
  },
  {
    name: 'a Go and Java mix',
    rows: [
      ['cmd/northwind/main.go', 'code'],
      ['cmd/northwind/main_test.go', 'tests'],
      ['internal/store/testdata/orders.json', 'tests'],
      ['src/main/java/acme/Order.java', 'code'],
      ['src/test/java/acme/OrderTest.java', 'tests'],
      ['doc/guide.adoc', 'docs'],
      ['go.mod', 'config'],
      ['Dockerfile', 'config'],
      ['Makefile', 'config'],
    ],
  },
];

describe('kindOf', () => {
  for (const layout of LAYOUTS) {
    it(`sorts the paths of ${layout.name}`, () => {
      const kinds = layout.rows.map(([path]) => [path, kindOf({ path })]);
      expect(kinds).toEqual(layout.rows.map(([path, kind]) => [path, kind]));
    });
  }

  it('calls the git folder history', () => {
    expect(kindOf({ path: '.git/refs/heads/main' })).toBe('history');
    expect(kindOf({ path: '.git' })).toBe('history');
    expect(kindOf({ path: '.gitignore' })).toBe('config');
  });

  it('drops a leading dot slash', () => {
    expect(kindOf({ path: './docs/a.md' })).toBe('docs');
    expect(kindOf({ path: './.github/workflows/ci.yml' })).toBe('config');
  });

  it('keeps a code file with a document name as code', () => {
    expect(kindOf({ path: 'src/history.ts' })).toBe('code');
    expect(kindOf({ path: 'src/readme.ts' })).toBe('code');
  });
});

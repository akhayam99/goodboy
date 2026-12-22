// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative, sep } from 'path';
import { describe, expect, it } from 'vitest';

const SRC = join(__dirname, '..', '..');
const REGISTRY = join(SRC, 'features', 'actions', 'registry.ts');
const KINDS = `features${sep}actions${sep}kinds${sep}`;

type PathParams = {
  readonly path: string;
};

const isSource = ({ path }: PathParams): boolean =>
  /\.(ts|tsx)$/.test(path) &&
  !/\.test\.(ts|tsx)$/.test(path) &&
  !/\.testing\.ts$/.test(path) &&
  !path.includes(`${sep}__tests__${sep}`);

const walk = ({ dir }: { readonly dir: string }): ReadonlyArray<string> =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      return walk({ dir: path });
    }
    return isSource({ path }) ? [path] : [];
  });

const SOURCES = walk({ dir: SRC });

type PatternParams = {
  readonly pattern: RegExp;
  readonly except?: ReadonlyArray<string>;
};

const filesWith = ({ pattern, except = [] }: PatternParams): ReadonlyArray<string> =>
  SOURCES.filter((path) => {
    const name = relative(SRC, path);
    return (
      !except.some((allowed) => name.startsWith(allowed)) &&
      pattern.test(readFileSync(path, 'utf8'))
    );
  }).map((path) => relative(SRC, path));

describe('every menu, palette row, shortcut and voice verb claims the run of its object', () => {
  it('wraps the run of every bound object in claimedRunOf', () => {
    const registry = readFileSync(REGISTRY, 'utf8');
    expect(registry).toMatch(/run:\s*claimedRunOf\(/);
    expect(registry).not.toMatch(/export const bindKind/);
  });

  it('never calls the run of an action definition around the registry', () => {
    expect(
      filesWith({
        pattern: /\.run\(\{\s*facts\b/,
        except: [KINDS, 'features/actions/registry.ts'],
      }),
    ).toEqual([]);
  });

  it('lets only the controls hook say a run is already claimed', () => {
    expect(
      filesWith({
        pattern: /\bisRunClaimed\b/,
        except: [
          'features/actions/useActionControls/',
          'features/actions/useActionEnv/',
          'features/actions/claimedRunOf.ts',
          'features/actions/types.ts',
        ],
      }),
    ).toEqual([]);
  });

  it('lets no menu list run an object action around the funnel', () => {
    expect(
      filesWith({
        pattern: /\bbindTarget\([^)]*\)[^;]*\?\.run\(|\bbindTarget\([^)]*\)\.run\(/,
        except: ['features/actions/registry.ts'],
      }),
    ).toEqual([]);
  });
});

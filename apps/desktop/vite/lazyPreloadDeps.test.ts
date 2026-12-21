// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { UserConfig } from 'vite';
import { lazyPreloadDeps } from './lazyPreloadDeps';

type HostType = 'html' | 'js';

type Chunk = {
  readonly type: 'chunk' | 'asset';
  readonly isEntry?: boolean;
  readonly imports?: ReadonlyArray<string>;
};

type Resolve = (
  file: string,
  deps: string[],
  context: { hostId: string; hostType: HostType },
) => string[];

type Built = {
  readonly resolve: Resolve;
  readonly generate: (options: unknown, bundle: Record<string, Chunk>) => void;
};

const BUNDLE: Record<string, Chunk> = {
  'assets/index.js': { type: 'chunk', isEntry: true, imports: ['assets/store.js'] },
  'assets/store.js': { type: 'chunk', imports: ['assets/core.js', 'assets/index.js'] },
  'assets/core.js': { type: 'chunk', imports: [] },
  'assets/voiceEngine.js': { type: 'chunk', imports: ['assets/store.js', 'assets/phrases.js'] },
  'assets/phrases.js': { type: 'chunk', imports: ['assets/core.js'] },
  'assets/index.css': { type: 'asset' },
};

const LAZY_DEPS = [
  'assets/voiceEngine.js',
  'assets/store.js',
  'assets/core.js',
  'assets/phrases.js',
];

const build = (): Built => {
  const plugin = lazyPreloadDeps();
  const config = (plugin.config as () => UserConfig)();
  const modulePreload = config.build?.modulePreload;
  if (typeof modulePreload !== 'object' || modulePreload.resolveDependencies == null) {
    throw new Error('the plugin sets no resolveDependencies');
  }
  return {
    resolve: modulePreload.resolveDependencies as Resolve,
    generate: plugin.generateBundle as Built['generate'],
  };
};

type ResolveParams = {
  readonly built: Built;
  readonly hostType: HostType;
};

const resolved = ({ built, hostType }: ResolveParams): string[] =>
  built.resolve('assets/voiceEngine.js', [...LAZY_DEPS], {
    hostId: hostType === 'js' ? 'assets/index.js' : 'index.html',
    hostType,
  });

describe('lazyPreloadDeps', () => {
  it('drops from a lazy import the files the entry already loaded', () => {
    const built = build();
    built.generate({}, BUNDLE);
    expect(resolved({ built, hostType: 'js' })).toEqual([
      'assets/voiceEngine.js',
      'assets/phrases.js',
    ]);
  });

  it('keeps every preload of the html entry, so the first load stays counted whole', () => {
    const built = build();
    built.generate({}, BUNDLE);
    expect(resolved({ built, hostType: 'html' })).toEqual(LAZY_DEPS);
  });

  it('keeps the whole list for a bundle with no entry, such as a worker', () => {
    const built = build();
    built.generate({}, { 'assets/worker.js': { type: 'chunk', imports: ['assets/core.js'] } });
    expect(resolved({ built, hostType: 'js' })).toEqual(LAZY_DEPS);
  });

  it('runs on build only', () => {
    expect(lazyPreloadDeps().apply).toBe('build');
  });
});

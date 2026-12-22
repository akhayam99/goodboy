import type { Plugin } from 'vite';

const LAZY_PRELOAD_PLUGIN_NAME = 'goodboy-lazy-preload-deps';

type BundleEntry = {
  readonly type: string;
  readonly isEntry?: boolean;
  readonly imports?: ReadonlyArray<string>;
};

type CollectParams = {
  readonly bundle: Readonly<Record<string, BundleEntry>>;
  readonly loaded: Set<string>;
};

const collectLoadedAtStart = ({ bundle, loaded }: CollectParams): void => {
  const pending = Object.keys(bundle).filter((file) => bundle[file].isEntry === true);
  while (pending.length > 0) {
    const file = pending.pop();
    if (file == null || loaded.has(file)) {
      continue;
    }
    loaded.add(file);
    pending.push(...(bundle[file]?.imports ?? []));
  }
};

export const lazyPreloadDeps = (): Plugin => {
  const loaded = new Set<string>();
  return {
    name: LAZY_PRELOAD_PLUGIN_NAME,
    apply: 'build',
    config: () => ({
      build: {
        modulePreload: {
          resolveDependencies: (_file, deps, { hostType }) =>
            hostType === 'js' ? deps.filter((dep) => !loaded.has(dep)) : deps,
        },
      },
    }),
    generateBundle: (_options, bundle) => {
      collectLoadedAtStart({ bundle, loaded });
    },
  };
};

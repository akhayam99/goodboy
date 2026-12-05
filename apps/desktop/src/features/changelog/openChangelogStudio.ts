import { useAppStore } from '../../store';

export const openChangelogStudio = (): void => {
  useAppStore.getState().navigate({ studio: { kind: 'changelog' }, mode: 'replace' });
};

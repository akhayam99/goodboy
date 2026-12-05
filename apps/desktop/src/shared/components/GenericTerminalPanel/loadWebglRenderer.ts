import type { Terminal } from '@xterm/xterm';
import { WebglAddon } from '@xterm/addon-webgl';

type Params = {
  readonly term: Terminal;
  readonly onLoss: () => void;
};

export const loadWebglRenderer = ({ term, onLoss }: Params): WebglAddon | null => {
  try {
    const webgl = new WebglAddon();
    webgl.onContextLoss(() => {
      webgl.dispose();
      onLoss();
    });
    term.loadAddon(webgl);
    return webgl;
  } catch {
    return null;
  }
};

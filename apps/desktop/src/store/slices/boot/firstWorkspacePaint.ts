type Gate = {
  isOpen: boolean;
  waiters: Array<() => void>;
};

const gate: Gate = { isOpen: false, waiters: [] };

export const firstWorkspacePaint = {
  close: (): void => {
    gate.isOpen = false;
    gate.waiters = [];
  },
  open: (): void => {
    gate.isOpen = true;
    for (const release of gate.waiters.splice(0)) {
      release();
    }
  },
  wait: (): Promise<void> => {
    if (gate.isOpen) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      gate.waiters.push(resolve);
    });
  },
};

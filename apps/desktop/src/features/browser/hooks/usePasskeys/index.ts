import { useRef, useState } from 'react';
import { browserHost } from '../../browserHost';
import type { BrowserPasskey, BrowserPasskeys } from '../../types';

type FailedParams = {
  readonly error: unknown;
};

type Params = {
  readonly onFailed: (params: FailedParams) => void;
};

export const usePasskeys = ({ onFailed }: Params): BrowserPasskeys => {
  const [rows, setRows] = useState<ReadonlyArray<BrowserPasskey> | null>(null);
  const latest = useRef(0);

  return {
    rows,
    read: () => {
      latest.current += 1;
      const asked = latest.current;
      void browserHost.passkeyList().then(
        (listed) => {
          if (asked === latest.current) {
            setRows(listed);
          }
        },
        (error: unknown) => {
          if (asked === latest.current) {
            onFailed({ error });
          }
        },
      );
    },
    remove: async ({ credentialId }) => {
      latest.current += 1;
      const asked = latest.current;
      try {
        const kept = await browserHost.passkeyRemove({ credentialId });
        if (asked === latest.current) {
          setRows(kept);
        }
      } catch (error: unknown) {
        onFailed({ error });
      }
    },
  };
};

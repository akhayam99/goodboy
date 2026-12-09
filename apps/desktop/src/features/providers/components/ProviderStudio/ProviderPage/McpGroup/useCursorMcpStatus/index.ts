import { useCallback, useEffect, useRef, useState } from 'react';
import { cursorMcpStatus, type CursorMcpStatus } from '../../../../../cursorMcp/cursorMcpStatus';

type Params = {
  readonly repoPath: string;
};

type Result = {
  readonly status: CursorMcpStatus | null;
  readonly isLoading: boolean;
  readonly reload: () => void;
};

export const useCursorMcpStatus = ({ repoPath }: Params): Result => {
  const [status, setStatus] = useState<CursorMcpStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const latest = useRef(0);

  const load = useCallback(() => {
    latest.current += 1;
    const ticket = latest.current;
    setIsLoading(true);
    void cursorMcpStatus({ repoPath })
      .then((next) => {
        if (ticket !== latest.current) {
          return;
        }
        setStatus(next);
      })
      .catch(() => {
        if (ticket !== latest.current) {
          return;
        }
        setStatus({ servers: [], reason: 'spawn_failed' });
      })
      .finally(() => {
        if (ticket === latest.current) {
          setIsLoading(false);
        }
      });
  }, [repoPath]);

  useEffect(() => {
    load();
    return () => {
      latest.current += 1;
    };
  }, [load]);

  return { status, isLoading, reload: load };
};

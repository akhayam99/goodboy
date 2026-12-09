import { useCallback, useEffect, useRef, useState } from 'react';
import type { McpProviderId } from '../McpProviderId';
import { codexMcpStatus } from '../../../../../cursorMcp/codexMcpStatus';
import { cursorMcpStatus, type CursorMcpStatus } from '../../../../../cursorMcp/cursorMcpStatus';

type Params = {
  readonly providerId: McpProviderId;
  readonly repoPath: string;
};

type Result = {
  readonly status: CursorMcpStatus | null;
  readonly isLoading: boolean;
  readonly reload: () => void;
};

export const useMcpStatus = ({ providerId, repoPath }: Params): Result => {
  const [status, setStatus] = useState<CursorMcpStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const latest = useRef(0);

  const load = useCallback(() => {
    latest.current += 1;
    const ticket = latest.current;
    setIsLoading(true);
    void (providerId === 'codex' ? codexMcpStatus() : cursorMcpStatus({ repoPath }))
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
  }, [providerId, repoPath]);

  useEffect(() => {
    load();
    return () => {
      latest.current += 1;
    };
  }, [load]);

  return { status, isLoading, reload: load };
};

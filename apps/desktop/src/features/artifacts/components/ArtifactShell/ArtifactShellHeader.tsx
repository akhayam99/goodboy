import { PaneTitleRow, TruncatedText } from '@goodboy/ui';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import type { ArtifactActionTarget } from '../../../actions/types';
import { useObjectMenuTrigger } from '../../../actions/useObjectMenuTrigger';
import {
  ARTIFACT_HEADER_ANCHOR,
  ArtifactHeaderMenuContext,
  artifactViewingOf,
} from './artifactHeaderMenu';

type Props = {
  readonly title: string;
  readonly actions: ReactNode;
  readonly meta: ReactNode;
};

export const ArtifactShellHeader = ({ title, actions, meta }: Props) => {
  const targetRef = useRef<ArtifactActionTarget | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const register = useCallback((target: ArtifactActionTarget | null) => {
    targetRef.current = target;
    setViewingId(target === null ? null : (artifactViewingOf({ target })?.id ?? null));
  }, []);
  const readTarget = useCallback(() => targetRef.current, []);
  const menu = useObjectMenuTrigger({
    target: null,
    anchorKey: ARTIFACT_HEADER_ANCHOR,
    onBeforeOpen: readTarget,
    viewing: viewingId === null ? null : { kind: 'artifact', id: viewingId },
  });

  return (
    <ArtifactHeaderMenuContext.Provider value={register}>
      <div
        data-testid="artifact-shell-header"
        className="min-w-0"
        onContextMenu={menu.onContextMenu}
        onKeyDown={menu.onKeyDown}
      >
        <PaneTitleRow
          titleTestId="artifact-title"
          title={<TruncatedText as="span">{title}</TruncatedText>}
          meta={meta}
          actions={actions}
        />
      </div>
    </ArtifactHeaderMenuContext.Provider>
  );
};

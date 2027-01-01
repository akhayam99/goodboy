import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { WorkspaceId } from '@goodboy/types';
import { Button, EmptyLine } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { SettingsFold } from '../../../../shared/components/SettingsFold';
import { SECRETS_LABEL, SECRETS_ROW } from '../../secretsRow';
import { SettingAnchor } from './SettingAnchor';
import { SECRET_KIND_LABEL, SecurityFindingRow } from './SecurityFindingRow';
import { computerWord } from '../../../../shared/platform/computerWord';

type Props = {
  readonly workspaceId: WorkspaceId;
};

const SECRETS_HINT = `Keys or tokens in your saved scripts. This text never leaves your ${computerWord()}.`;

export const SecurityFindingsSection = ({ workspaceId }: Props) => {
  const [status, setStatus] = useState<'loading' | 'ready'>('loading');
  const loadSecurityFindings = useAppStore((state) => state.loadSecurityFindings);
  const dismissSecurityFinding = useAppStore((state) => state.dismissSecurityFinding);
  const flagSecurityFindingAgain = useAppStore((state) => state.flagSecurityFindingAgain);
  const open = useAppStore(useShallow((state) => state.openSecurityFindings[workspaceId] ?? []));
  const dismissed = useAppStore(
    useShallow((state) => state.dismissedSecurityFindings[workspaceId] ?? []),
  );
  const projectScripts = useAppStore(
    useShallow((state) => state.projectScripts[workspaceId] ?? []),
  );
  const projectNameById = useAppStore(
    useShallow((state) =>
      Object.fromEntries(state.projects.map((project) => [project.id, project.name])),
    ),
  );
  const [isDismissedOpen, setIsDismissedOpen] = useState(false);

  useEffect(() => {
    setStatus('loading');
    void loadSecurityFindings({ workspaceId }).finally(() => setStatus('ready'));
  }, [loadSecurityFindings, workspaceId]);

  return (
    <SettingAnchor rowKey={SECRETS_ROW}>
      <SettingsFold
        key={open.length > 0 ? 'found' : 'none'}
        label={SECRETS_LABEL}
        note={status === 'loading' ? null : open.length === 0 ? 'None' : `${open.length} found`}
        isOpenAtStart={open.length > 0}
      >
        <p className="text-meta text-muted-foreground">{SECRETS_HINT}</p>
        {open.length > 0 && (
          <p className="text-meta text-faint-foreground">
            Keep the value in your shell or in a .env file git ignores, and use its name instead:{' '}
            <code>$DEPLOY_TOKEN</code>.
          </p>
        )}
        {status === 'ready' && open.length === 0 && (
          <EmptyLine>Nothing found in your saved scripts.</EmptyLine>
        )}
        {open.map((finding) => (
          <SecurityFindingRow
            key={finding.id}
            finding={finding}
            projectScripts={projectScripts}
            projectNameById={projectNameById}
            onNotASecret={({ finding: target }) =>
              dismissSecurityFinding({ workspaceId, findingId: target.id })
            }
          />
        ))}
        {dismissed.length > 0 && (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => setIsDismissedOpen((value) => !value)}
              className="self-start text-meta text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
            >
              {`Dismissed ${dismissed.length}`}
            </button>
            {isDismissedOpen &&
              dismissed.map((finding) => (
                <div
                  key={finding.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-fill px-3 py-2 text-meta text-muted-foreground"
                >
                  <span className="font-mono">
                    {SECRET_KIND_LABEL[finding.secretKind]} ending ••••{finding.last4}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      void flagSecurityFindingAgain({ workspaceId, findingId: finding.id })
                    }
                  >
                    Flag again
                  </Button>
                </div>
              ))}
          </div>
        )}
      </SettingsFold>
    </SettingAnchor>
  );
};

import { useEffect, useState } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { Input } from '@goodboy/ui';
import { DEFAULT_BRANCH_PREFIX } from '../../../settings';
import { NO_DICTATION } from '../../../../../shared/dictation/NO_DICTATION';
import type { SettingSave } from '../../../hooks/useSettingSave';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly save: SettingSave<string>;
};

type PrefixParams = {
  readonly input: string;
};

const sanitized = ({ input }: PrefixParams): string =>
  input
    .toLowerCase()
    .replace(/[^a-z0-9/-]+/g, '')
    .replace(/\/{2,}/g, '/')
    .replace(/^[-/]+/, '')
    .slice(0, 16);

const committedPrefix = ({ input }: PrefixParams): string => input.trim().replace(/[-/]+$/, '');

export const BranchPrefixInput = ({ workspaceId, save: prefixSave }: Props) => {
  const [draftPrefix, setDraftPrefix] = useState<string | null>(null);
  useEffect(() => {
    setDraftPrefix(null);
  }, [workspaceId]);

  const commitBranchPrefix = () => {
    if (draftPrefix === null) {
      return;
    }
    const cleaned = committedPrefix({ input: draftPrefix });
    const next = cleaned === '' ? DEFAULT_BRANCH_PREFIX : cleaned;
    setDraftPrefix(null);
    if (next === prefixSave.value) {
      return;
    }
    void prefixSave.save({ value: next });
  };

  return (
    <Input
      {...NO_DICTATION}
      type="text"
      value={draftPrefix ?? prefixSave.value}
      onChange={(e) => setDraftPrefix(sanitized({ input: e.target.value }))}
      onBlur={commitBranchPrefix}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          commitBranchPrefix();
        }
      }}
      placeholder={DEFAULT_BRANCH_PREFIX}
      maxLength={16}
      spellCheck={false}
      autoComplete="off"
      aria-label="Branch prefix"
      className="w-24 font-mono text-code"
    />
  );
};

import { useState } from 'react';
import { Button, FormActions, Input, SegmentedTabs } from '@goodboy/ui';

import type { NewRule } from '../../hooks/usePermissionRules';
import { NO_DICTATION } from '../../../../shared/dictation/NO_DICTATION';

type Props = {
  readonly onAdd: (rule: NewRule) => Promise<boolean>;
  readonly onClose: () => void;
};

type Decision = NewRule['decision'];
type Where = NewRule['where'];

type Suggestion = {
  readonly command: string;
  readonly decision: Decision;
};

const SUGGESTIONS: ReadonlyArray<Suggestion> = [
  { command: 'git status', decision: 'allow' },
  { command: 'pnpm test', decision: 'allow' },
  { command: 'git push', decision: 'deny' },
];

const DECISIONS = [
  { value: 'allow', label: 'Allow' },
  { value: 'deny', label: 'Never' },
] as const satisfies ReadonlyArray<{ readonly value: Decision; readonly label: string }>;

const WHERE = [
  { value: 'workspace', label: 'This workspace' },
  { value: 'global', label: 'All workspaces' },
] as const satisfies ReadonlyArray<{ readonly value: Where; readonly label: string }>;

export const AddRuleForm = ({ onAdd, onClose }: Props) => {
  const [decision, setDecision] = useState<Decision>('allow');
  const [command, setCommand] = useState('');
  const [where, setWhere] = useState<Where>('workspace');
  const [isSaving, setIsSaving] = useState(false);
  const trimmed = command.trim();

  const submit = async () => {
    if (trimmed === '') {
      return;
    }
    setIsSaving(true);
    try {
      const isAdded = await onAdd({ decision, command: trimmed, where });
      if (isAdded) {
        onClose();
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form
      aria-label="Add rule"
      className="flex flex-col gap-default rounded-lg bg-subtle p-default"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="flex flex-wrap items-center gap-default">
        <SegmentedTabs
          size="sm"
          ariaLabel="Decision"
          options={DECISIONS}
          value={decision}
          onChange={setDecision}
        />
        <Input
          {...NO_DICTATION}
          aria-label="Commands starting with"
          placeholder="pnpm test"
          value={command}
          onChange={(event) => setCommand(event.target.value)}
          className="min-w-40 flex-1 font-mono"
        />
        <SegmentedTabs
          size="sm"
          ariaLabel="Where"
          options={WHERE}
          value={where}
          onChange={setWhere}
        />
      </div>
      <FormActions
        leading={
          <>
            <span className="text-meta text-muted-foreground">Try</span>
            {SUGGESTIONS.map((suggestion) => (
              <Button
                key={suggestion.command}
                size="xs"
                variant="quiet"
                onClick={() => {
                  setCommand(suggestion.command);
                  setDecision(suggestion.decision);
                }}
                className="font-mono"
              >
                {suggestion.command}
              </Button>
            ))}
          </>
        }
      >
        <Button size="sm" variant="ghost" onClick={onClose} className="text-muted-foreground">
          Cancel
        </Button>
        <Button size="sm" type="submit" disabled={trimmed === ''} isBusy={isSaving}>
          Add rule
        </Button>
      </FormActions>
    </form>
  );
};

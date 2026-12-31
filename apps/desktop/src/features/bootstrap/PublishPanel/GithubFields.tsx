import { useId } from 'react';
import { FieldError, Input, SegmentedTabs, fieldErrorAriaOf } from '@goodboy/ui';
import type { GithubRepoVisibility } from '@goodboy/core/github';
import { useAppStore } from '../../../store';
import { GithubFormBody } from '../../integrations/github/GithubFormBody';

type NameParams = {
  readonly name: string;
};

type VisibilityParams = {
  readonly visibility: GithubRepoVisibility;
};

type Props = {
  readonly name: string;
  readonly nameProblem: string | null;
  readonly visibility: GithubRepoVisibility | null;
  readonly isDisabled: boolean;
  readonly onName: (params: NameParams) => void;
  readonly onVisibility: (params: VisibilityParams) => void;
};

const VISIBILITY_OPTIONS = [
  { value: 'public', label: 'Public' },
  { value: 'private', label: 'Private' },
] as const;

export const GithubFields = ({
  name,
  nameProblem,
  visibility,
  isDisabled,
  onName,
  onVisibility,
}: Props) => {
  const nameId = useId();
  const errorId = useId();
  const shownProblem = name.trim() === '' ? null : nameProblem;
  const status = useAppStore((state) => state.githubStatus);
  if (status === null) {
    return null;
  }
  if (!status.available || status.mode === 'absent') {
    return <GithubFormBody workspaceId={null} />;
  }
  return (
    <div className="flex flex-col gap-default">
      <p className="text-meta text-muted-foreground">
        Connected as {status.user ?? 'your GitHub account'}
      </p>
      <div className="flex flex-col gap-tight">
        <label htmlFor={nameId} className="text-meta text-foreground">
          Repository name
        </label>
        <Input
          id={nameId}
          value={name}
          disabled={isDisabled}
          {...fieldErrorAriaOf({ id: errorId, error: shownProblem })}
          onChange={(event) => onName({ name: event.target.value })}
        />
        <FieldError id={errorId} error={shownProblem} />
      </div>
      <div className="flex flex-col gap-tight">
        <span className="text-meta text-foreground">Visibility</span>
        <SegmentedTabs
          size="sm"
          ariaLabel="Visibility"
          options={VISIBILITY_OPTIONS.map((option) => ({ ...option, disabled: isDisabled }))}
          value={visibility}
          onChange={(next) => onVisibility({ visibility: next })}
        />
        {visibility === null ? (
          <span className="text-meta text-muted-foreground">Pick who can see the repository.</span>
        ) : null}
      </div>
    </div>
  );
};

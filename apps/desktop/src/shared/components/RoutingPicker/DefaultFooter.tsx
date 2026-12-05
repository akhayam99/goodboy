import { Button, StatusDot } from '@goodboy/ui';

type Props = {
  readonly isChanged: boolean;
  readonly defaultSummary: string | undefined;
  readonly resetLabel: string;
  readonly onReset: (() => void) | undefined;
};

export const DefaultFooter = ({ isChanged, defaultSummary, resetLabel, onReset }: Props) => (
  <div className="flex items-center gap-2 px-3 py-2 text-meta">
    {isChanged ? <StatusDot tone="primary" size="sm" /> : null}
    <span className="min-w-0 flex-1 truncate text-muted-foreground">
      {defaultSummary == null ? 'Not the default' : `Default: ${defaultSummary}`}
    </span>
    {isChanged && onReset != null ? (
      <Button size="sm" variant="secondary" onClick={onReset}>
        {resetLabel}
      </Button>
    ) : null}
  </div>
);

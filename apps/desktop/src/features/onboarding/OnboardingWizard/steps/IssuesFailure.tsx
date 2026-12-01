import { Button, EmptyLine } from '@goodboy/ui';

type Props = {
  readonly failure: string;
  readonly onOpenTools: (() => void) | null;
};

export const IssuesFailure = ({ failure, onOpenTools }: Props) => (
  <div className="flex flex-col gap-1">
    <EmptyLine>{`Couldn't load your issues. ${failure}`}</EmptyLine>
    {onOpenTools === null ? null : (
      <div>
        <Button size="xs" variant="quiet" onClick={onOpenTools}>
          Open Tools
        </Button>
      </div>
    )}
  </div>
);

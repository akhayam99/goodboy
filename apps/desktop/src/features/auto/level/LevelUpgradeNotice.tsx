import type { WorkspaceId } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { actionIntentOf } from '../../actions/actionIntentOf';
import { LEVEL_COPY } from './levelCopy';
import { useLevelNotice } from '../hooks/useLevelNotice';

type Props = {
  readonly workspaceId: WorkspaceId;
};

const USE_FOUR = 'Use level 4';
const DISMISS = 'Hide this note';

export const LevelUpgradeNotice = ({ workspaceId }: Props) => {
  const { notice, isBusy, dismiss, takeFour } = useLevelNotice({ workspaceId });
  if (notice === null) {
    return null;
  }
  return (
    <section
      aria-label="What the update changed"
      className="flex flex-col gap-2 rounded-md bg-muted px-2 py-2 text-meta text-foreground"
    >
      <p>{`This update set the default to ${notice.level}, ${LEVEL_COPY[notice.level].name}.`}</p>
      {notice.lines.length > 0 ? (
        <ul className="flex flex-col gap-1 text-muted-foreground">
          {notice.lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : null}
      {notice.isFourOffered ? (
        <p className="text-muted-foreground">
          {`Runs used to go on without stopping. ${LEVEL_COPY[4].help}`}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        {notice.isFourOffered ? (
          <Button
            size="xs"
            variant="secondary"
            intent={actionIntentOf({ verb: USE_FOUR })}
            isBusy={isBusy}
            onClick={() => void takeFour()}
          >
            {USE_FOUR}
          </Button>
        ) : null}
        <Button
          size="xs"
          variant="ghost"
          intent={actionIntentOf({ verb: DISMISS })}
          disabled={isBusy}
          isBusy={isBusy && !notice.isFourOffered}
          onClick={() => void dismiss()}
        >
          {DISMISS}
        </Button>
      </div>
    </section>
  );
};

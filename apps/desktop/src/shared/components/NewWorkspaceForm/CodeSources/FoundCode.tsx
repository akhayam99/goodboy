import { useState } from 'react';
import { Button } from '@goodboy/ui';
import { useNow } from '../../../hooks/useNow';
import { formatAge } from '../../../utils/time/formatAge';
import { PickRows } from '../../PickRows';
import type { NewWorkspace } from '../useNewWorkspace';
import { LeaveOutRepositories } from './LeaveOutRepositories';
import { OtherWays } from './OtherWays';

const CHOICES_SHOWN = 5;

type Props = {
  readonly model: NewWorkspace;
};

export const FoundCode = ({ model }: Props) => {
  const { code, isBusy, takeMarked } = model;
  const now = useNow(60_000);
  const [isWhole, setIsWhole] = useState(false);
  const shown = isWhole ? code.choices : code.choices.slice(0, CHOICES_SHOWN);
  const hidden = code.choices.length - shown.length;
  const { marked } = code;
  return (
    <div className="flex min-w-0 flex-col gap-default">
      <div className="flex min-w-0 flex-col items-start gap-1">
        <div className="w-full min-w-0">
          <PickRows
            label="Where do you want to work?"
            items={shown.map((choice) => ({
              id: choice.path,
              title: choice.name,
              detail: choice.detail,
              end: choice.lastUsedAt === null ? null : formatAge({ from: choice.lastUsedAt, now }),
            }))}
            markedId={marked?.path ?? null}
            isDisabled={isBusy}
            onMark={({ id }) => code.mark({ path: id })}
            onEnter={takeMarked}
          />
        </div>
        {hidden === 0 ? null : (
          <Button size="xs" variant="quiet" onClick={() => setIsWhole(true)}>
            {`Show ${hidden} more`}
          </Button>
        )}
      </div>
      {marked === null || marked.repositories.length < 2 ? null : (
        <LeaveOutRepositories choice={marked} code={code} isBusy={isBusy} />
      )}
      <OtherWays model={model} />
    </div>
  );
};

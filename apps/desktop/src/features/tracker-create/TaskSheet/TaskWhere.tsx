import { useId } from 'react';
import { FieldError, Listbox, ScrollFade, SegmentedTabs, cn } from '@goodboy/ui';
import { IntegrationGlyph } from '../../../shared/components/IntegrationGlyph';
import type { TaskPlaceState } from '../hooks/useTaskPlace';
import { TASK_HOST_COPY } from '../TASK_HOST_COPY';
import type { TaskStop } from '../taskStopOf';
import type { TaskHost } from '../trackerCreateTypes';
import { ReadFailed } from '../../../shared/components/ReadFailed';

type Props = {
  readonly hosts: ReadonlyArray<TaskHost>;
  readonly where: TaskPlaceState;
  readonly stop: TaskStop | null;
  readonly isCreating: boolean;
};

const NOBODY = '';

export const TaskWhere = ({ hosts, where, stop, isCreating }: Props) => {
  const personErrorId = useId();
  const { host, place, places, people, kind } = where;
  if (host === null) {
    return null;
  }
  const copy = TASK_HOST_COPY[host.id];
  const noAnswer = `${copy.label} doesn't answer.`;
  const isPersonMissing = stop === 'no-person';

  return (
    <div className="flex min-w-0 flex-col gap-tight">
      {hosts.length < 2 ? null : (
        <ScrollFade orientation="horizontal" scrollbar="none" fadeFrom="elevated">
          <SegmentedTabs
            ariaLabel="Where"
            size="xs"
            options={hosts.map(({ id }) => ({
              value: id,
              label: TASK_HOST_COPY[id].label,
              glyph: <IntegrationGlyph provider={id} />,
              disabled: isCreating,
            }))}
            value={host.id}
            onChange={(id) => where.pickHost({ id })}
          />
        </ScrollFade>
      )}
      <div
        className={cn('grid min-w-0 grid-cols-1 gap-tight', where.hasPeople && 'sm:grid-cols-2')}
      >
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-meta text-muted-foreground">{copy.place}</span>
          <Listbox
            ariaLabel={copy.place}
            size="md"
            isBlock
            disabled={isCreating || places.status === 'failed'}
            isBusy={places.status === 'loading'}
            noun={copy.place.toLowerCase()}
            emptyLabel={`No ${copy.place.toLowerCase()} takes a task from you.`}
            placeholder={places.status === 'loading' ? 'Loading…' : 'Choose'}
            options={(places.value?.places ?? []).map(({ id, name }) => ({
              value: id,
              label: name,
              ...(host.id === 'jira' && { keywords: id }),
            }))}
            value={place?.id ?? null}
            onChange={(id) => where.pickPlace({ id })}
          />
          {where.isPlacePublic ? (
            <span role="status" className="text-meta text-muted-foreground">
              {`This ${copy.place.toLowerCase()} is public.`}
            </span>
          ) : null}
          {places.value?.isCut === true ? (
            <span className="text-meta text-muted-foreground">
              {`Not every ${copy.place.toLowerCase()} is listed.`}
            </span>
          ) : null}
        </div>
        {where.hasPeople ? (
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-meta text-muted-foreground">Person</span>
            <Listbox
              ariaLabel="Person"
              size="md"
              isBlock
              disabled={isCreating || place === null || people.status === 'failed'}
              isBusy={people.status === 'loading'}
              noun="person"
              options={[
                { value: NOBODY, label: 'Nobody' },
                ...(people.value ?? []).map(({ id, name }) => ({ value: id, label: name })),
              ]}
              value={where.personId ?? NOBODY}
              {...(isPersonMissing && { errorId: personErrorId })}
              onChange={(id) => where.pickPerson({ id: id === NOBODY ? null : id })}
            />
            <FieldError
              id={personErrorId}
              error={isPersonMissing ? `${place?.name ?? copy.place} needs a person.` : null}
            />
          </div>
        ) : null}
      </div>
      {places.status === 'failed' ? <ReadFailed text={noAnswer} onRetry={places.retry} /> : null}
      {people.status === 'failed' && kind.status !== 'failed' ? (
        <ReadFailed text="The people couldn't be read." onRetry={people.retry} />
      ) : null}
      {kind.status === 'failed' ? <ReadFailed text={noAnswer} onRetry={kind.retry} /> : null}
    </div>
  );
};

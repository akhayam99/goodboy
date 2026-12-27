import { Button, SectionLabel } from '@goodboy/ui';
import type { PickUpModel } from '../hooks/usePickUp';
import { listKeyDownOf } from '../listKeyDownOf';
import { openBoard } from '../openBoard';
import { PickUpRow } from './PickUpRow';

type Props = {
  readonly pickUp: PickUpModel;
};

const TITLE = 'Pick up where you left off';

export const PickUp = ({ pickUp }: Props) => {
  const { items, hasMore } = pickUp;
  if (items.length === 0) {
    return null;
  }
  return (
    <section aria-label={TITLE} data-home-pick-up="" className="flex min-w-0 flex-col gap-1">
      <span className="flex h-7 items-center">
        <SectionLabel label={TITLE} headingLevel={2} />
      </span>
      <ul
        aria-label={TITLE}
        onKeyDown={(event) => listKeyDownOf({ event })}
        className="flex min-w-0 flex-col"
      >
        {items.map((item) => (
          <PickUpRow key={item.session.id} item={item} />
        ))}
      </ul>
      {hasMore ? (
        <span className="flex">
          <Button size="sm" variant="quiet" isFlush onClick={openBoard}>
            All sessions
          </Button>
        </span>
      ) : null}
    </section>
  );
};

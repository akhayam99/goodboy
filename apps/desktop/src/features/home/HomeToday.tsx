import { useId } from 'react';
import { SectionLabel } from '@goodboy/ui';
import { Behind } from './Behind';
import type { useHomeModel } from './hooks/useHomeModel';

type Props = {
  readonly model: ReturnType<typeof useHomeModel>;
};

const TITLE = 'Today';

export const HomeToday = ({ model }: Props) => {
  const listId = useId();
  return (
    <section aria-label={TITLE} data-home-today="" className="flex min-w-0 flex-col gap-1">
      <span className="flex h-7 items-center">
        <SectionLabel label={TITLE} headingLevel={2} />
      </span>
      <Behind id={listId} door="day" model={model} />
    </section>
  );
};

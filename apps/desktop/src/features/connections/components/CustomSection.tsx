import type { ReactNode } from 'react';
import { Button, SectionHeader } from '@goodboy/ui';
import { Plus } from '@goodboy/ui/icons';
import { actionIntentOf } from '../../actions/actionIntentOf';

type Props = {
  readonly label: string;
  readonly description: string;
  readonly addLabel: string;
  readonly isAddHidden: boolean;
  readonly onAdd: () => void;
  readonly children: ReactNode;
};

export const CustomSection = ({
  label,
  description,
  addLabel,
  isAddHidden,
  onAdd,
  children,
}: Props) => (
  <section aria-label={label} className="flex flex-col gap-tight">
    <div className="flex flex-col">
      <SectionHeader
        label={label}
        headingLevel={2}
        action={
          isAddHidden ? null : (
            <Button
              size="sm"
              variant="quiet"
              intent={actionIntentOf({ verb: 'add' })}
              onClick={onAdd}
            >
              <Plus aria-hidden />
              {addLabel}
            </Button>
          )
        }
      />
      <p className="text-meta text-faint-foreground">{description}</p>
    </div>
    {children}
  </section>
);

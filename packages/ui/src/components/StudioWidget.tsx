import type { ReactNode } from 'react';
import { cn } from '../cn';
import { SectionHeader } from './SectionHeader';

type Props = {
  readonly label: string;
  readonly hint?: string;
  readonly icon?: ReactNode;
  readonly action?: ReactNode;
  readonly variant?: 'framed' | 'frameless';
  readonly presentation?: 'widget' | 'section';
  readonly isTable?: boolean;
  readonly className?: string;
  readonly children: ReactNode;
};

const FRAME = 'material-pane rounded-lg bg-fill p-default in-data-[material=glass]:bg-subtle';
const TABLE_FRAME = 'px-2';

export const StudioWidget = ({
  label,
  hint,
  icon,
  action,
  variant = 'framed',
  presentation = 'widget',
  isTable = false,
  className,
  children,
}: Props) => {
  const isFramed = variant === 'framed';
  const header = <SectionHeader label={label} hint={hint} icon={icon} action={action} />;
  return (
    <section
      className={cn(
        'flex flex-col gap-default',
        presentation === 'widget' && isFramed && FRAME,
        presentation === 'widget' && isFramed && isTable && TABLE_FRAME,
        className,
      )}
    >
      {isTable && isFramed && presentation === 'widget' ? (
        <div className="px-2">{header}</div>
      ) : (
        header
      )}
      {presentation === 'section' ? (
        <div className={cn(isFramed && FRAME, isFramed && isTable && TABLE_FRAME)}>{children}</div>
      ) : (
        children
      )}
    </section>
  );
};

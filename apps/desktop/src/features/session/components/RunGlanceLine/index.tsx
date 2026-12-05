import type { ReactNode } from 'react';
import { cn, tintClasses } from '@goodboy/ui';
import { FactDot } from '../../../../shared/components/SettingChip/FactDot';
import { SettingLookContext } from '../../../../shared/components/SettingChip/settingLookContext';
import type { Glance } from '../../glance/glanceOf';

type Props = {
  readonly glance: Glance;
  readonly spend: string | null;
  readonly settings: ReactNode;
  readonly isStateShown?: boolean;
};

export const RunGlanceLine = ({ glance, spend, settings, isStateShown = true }: Props) => {
  const tint = tintClasses(glance.tone);

  return (
    <div
      data-glance={glance.state}
      className="flex min-h-6 min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 text-meta"
    >
      {isStateShown ? (
        <span
          aria-hidden="true"
          className={cn(
            'inline-block size-1.5 shrink-0 rounded-full',
            tint.dot,
            glance.isLive && 'motion-safe:animate-soft-pulse',
          )}
        />
      ) : null}
      <span
        role="status"
        aria-live="polite"
        className="flex min-w-0 items-center gap-2 empty:hidden"
      >
        {isStateShown ? (
          <span className={cn('shrink-0 text-row', tint.text)}>{glance.word}</span>
        ) : null}
        {glance.sentence === '' ? null : (
          <>
            {isStateShown ? <FactDot /> : null}
            <span className="min-w-0 truncate text-muted-foreground">{glance.sentence}</span>
          </>
        )}
      </span>
      {spend === null ? null : (
        <>
          <FactDot />
          <span className="shrink-0 tabular-nums text-faint-foreground">{spend}</span>
        </>
      )}
      {settings === null ? null : (
        <SettingLookContext.Provider value="fact">{settings}</SettingLookContext.Provider>
      )}
    </div>
  );
};

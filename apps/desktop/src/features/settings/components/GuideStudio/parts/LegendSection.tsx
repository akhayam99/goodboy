import { tintClasses } from '@goodboy/ui';
import { MODE_COPY, PICKER_MODES } from '../../../../../shared/copy/modeCopy';
import { contextUsageTone } from '../../../../session/contextUsageTone';
import { LegendaGrid } from './LegendaGrid';
import { LegendBlock } from './LegendBlock';
import { LegendSessionMarks } from './LegendSessionMarks';

type Props = Record<never, never>;

export const LegendSection = ({}: Props) => (
  <div className="flex flex-col gap-section">
    <LegendBlock title="Session marks">
      <LegendSessionMarks />
    </LegendBlock>

    <LegendBlock title="Dots in the sidebar, rail and panes">
      <LegendaGrid
        rows={[
          {
            dot: tintClasses('info').dot,
            label: 'running',
            desc: 'work is running, or the context changed',
          },
          {
            dot: tintClasses('primary').dot,
            label: 'new reply',
            desc: "a chat has a reply you haven't read",
          },
          {
            dot: tintClasses('warning').dot,
            label: 'needs you',
            desc: 'something waits for you',
          },
          {
            dot: tintClasses('danger').dot,
            label: 'failed',
            desc: "a check failed on a branch, or the context couldn't update",
          },
        ]}
      />
    </LegendBlock>

    <LegendBlock title="Steps and agents">
      <LegendaGrid
        rows={[
          {
            dot: tintClasses('warning').dot,
            label: 'waiting',
            desc: 'needs your answer, permission or approval',
          },
          { dot: tintClasses('danger').dot, label: 'failed', desc: 'ended with an error' },
          {
            dot: tintClasses('neutral').dot,
            label: 'the rest',
            desc: 'running, done or skipped, no color',
          },
        ]}
      />
    </LegendBlock>

    <LegendBlock title="Permission modes">
      <LegendaGrid
        rows={[...PICKER_MODES].reverse().map((mode) => ({
          dot: tintClasses(MODE_COPY[mode].tone).dot,
          label: MODE_COPY[mode].label,
          desc: MODE_COPY[mode].short.replace(/\.$/, '').toLowerCase(),
        }))}
      />
    </LegendBlock>

    <LegendBlock title="Context meter">
      <LegendaGrid
        rows={[
          {
            dot: contextUsageTone({ pct: 0, prefix: 'bg' }),
            label: 'under 50%',
            desc: 'plenty of room',
          },
          {
            dot: contextUsageTone({ pct: 0.5, prefix: 'bg' }),
            label: '50 to 75%',
            desc: 'keep an eye on it',
          },
          {
            dot: contextUsageTone({ pct: 0.75, prefix: 'bg' }),
            label: '75 to 90%',
            desc: 'wrap up or summarize soon',
          },
          {
            dot: contextUsageTone({ pct: 0.9, prefix: 'bg' }),
            label: '90% or more',
            desc: 'start a new session',
          },
        ]}
      />
    </LegendBlock>
  </div>
);

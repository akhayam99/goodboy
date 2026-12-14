import { TEXT_ROLE, cn } from '@goodboy/ui';
import { AutoLiveRowView } from '../../../../../../features/auto/chat/AutoLiveRowView';
import { leadLiveRowFacts, type LeadLiveRowState } from './leadLiveRowFacts';

type Props = {
  readonly states: ReadonlyArray<LeadLiveRowState>;
};

export const LeadLiveRowScene = ({ states }: Props) => (
  <div className="flex w-[720px] flex-col gap-4 bg-background p-6 text-ui">
    <p className={cn('text-prose', TEXT_ROLE.label)}>
      I will stream the ledger rows to CSV in payments-api and run its tests.
    </p>
    {states.map((state) => {
      const facts = leadLiveRowFacts({ state });
      return facts === null ? null : <AutoLiveRowView key={state} facts={facts} />;
    })}
  </div>
);

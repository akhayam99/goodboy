import { TruncatedText } from '@goodboy/ui';
import type { LeadFact } from './leadFactsOf';

type Props = {
  readonly fact: LeadFact;
};

export const LeadFactView = ({ fact }: Props) => (
  <section data-lead-note={fact.heading} className="flex min-w-0 flex-col gap-1">
    <h3 className="text-ui text-foreground">{fact.heading}</h3>
    {fact.lines.map((line) => (
      <TruncatedText key={line} className="min-w-0 text-meta text-muted-foreground">
        {line}
      </TruncatedText>
    ))}
  </section>
);

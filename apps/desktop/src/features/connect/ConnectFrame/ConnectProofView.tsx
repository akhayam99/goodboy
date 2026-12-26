import { Avatar, ICON_SIZE } from '@goodboy/ui';
import { Check, Minus } from '@goodboy/ui/icons';
import type { ConnectProof } from '../connectProof';
import { connectEndLineOf } from '../connectEndLineOf';

type Props = {
  readonly proof: Pick<ConnectProof, 'who' | 'name' | 'where' | 'facts' | 'items' | 'endsAt'>;
};

export const ConnectProofView = ({ proof }: Props) => {
  const endLine = connectEndLineOf({ endsAt: proof.endsAt });
  return (
    <div className="flex min-w-0 flex-col gap-tight">
      <div className="flex min-w-0 items-center gap-tight">
        <Avatar
          url={null}
          alt={proof.who}
          initialsSource={proof.name}
          size="xl"
          initialsCount={2}
          look="tone"
        />
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-ui text-foreground">{proof.who}</span>
          <span className="truncate text-meta text-muted-foreground">{proof.where}</span>
        </div>
      </div>
      {proof.facts.length === 0 ? null : (
        <ul aria-label="What Goodboy can do" className="flex min-w-0 flex-col gap-1">
          {proof.facts.map((fact) => (
            <li key={fact.text} className="flex min-w-0 gap-tight text-ui">
              <span className="flex h-5 shrink-0 items-center">
                {fact.isAllowed ? (
                  <Check size={ICON_SIZE.row} aria-hidden className="text-success" />
                ) : (
                  <Minus size={ICON_SIZE.row} aria-hidden className="text-faint-foreground" />
                )}
              </span>
              <span
                className={
                  fact.isAllowed ? 'min-w-0 text-foreground' : 'min-w-0 text-muted-foreground'
                }
              >
                {fact.text}
              </span>
            </li>
          ))}
        </ul>
      )}
      {proof.items.length === 0 ? null : (
        <ul aria-label="Your open work" className="flex min-w-0 flex-col gap-1">
          {proof.items.map((item) => (
            <li key={item.id} className="flex min-w-0 gap-tight text-ui">
              <span className="shrink-0 tabular-nums text-faint-foreground">{item.id}</span>
              <span className="min-w-0 truncate text-foreground">{item.title}</span>
            </li>
          ))}
        </ul>
      )}
      {endLine === null ? null : <p className="text-meta text-faint-foreground">{endLine}</p>}
    </div>
  );
};

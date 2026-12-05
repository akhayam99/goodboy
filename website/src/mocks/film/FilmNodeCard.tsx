import { Check, CircleDashed, CircleStop } from '../generated/icons';
import { KindGlyph } from '../kit/KindGlyph';
import { AGENT_KIND_PALETTE, type AgentKind } from '../kit/spec';
import type { FilmEffort } from './FilmEffort';
import type { FilmModelName } from './FilmModelName';
import { FilmTag } from './FilmTag';

type Props = {
  readonly kind: AgentKind;
  readonly model: FilmModelName;
  readonly effort: FilmEffort;
  readonly note: string;
};

export const FilmNodeCard = ({ kind, model, effort, note }: Props) => (
  <span className="fmCard">
    <span className="fmCardTop">
      <KindGlyph kind={kind} className="fmGlyph" />
      <span className="fmRole">{AGENT_KIND_PALETTE[kind].label}</span>
      <span className="fmState">
        <CircleDashed size={14} className="fmQueued" />
        <svg className="fmRing" viewBox="0 0 14 14" aria-hidden="true">
          <circle className="fmRingTrack" cx="7" cy="7" r="5.5" />
          <circle className="fmRingRun" cx="7" cy="7" r="5.5" pathLength={1} />
        </svg>
        <span className="fmDone">
          <Check size={10} />
        </span>
        <CircleStop size={14} className="fmStop" />
      </span>
    </span>
    <FilmTag model={model} effort={effort} />
    {note === '' ? null : <span className="fmNote">{note}</span>}
  </span>
);

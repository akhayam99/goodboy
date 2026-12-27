import type { SpineEvent } from '../../../timeline/sessionSpineTypes';

type Params = {
  readonly event: Pick<SpineEvent, 'parts'>;
};

export const eventWordsOf = ({ event }: Params): string => {
  const said = event.parts
    .filter((part) => part.kind !== 'agent' || !part.isSubject)
    .map((part) => (part.kind === 'agent' ? part.label : part.text))
    .join(' ')
    .replace(/\s+/g, ' ')
    .replace(/^[:\s]+/, '');
  return `${said.charAt(0).toUpperCase()}${said.slice(1)}`;
};

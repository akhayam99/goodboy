import type { PublishChange } from './usePublishForm';

type Params = {
  readonly changed: PublishChange;
  readonly name: string;
};

export const publishChangeLineOf = ({ changed, name }: Params): string =>
  changed === 'before'
    ? 'The files changed since you looked. Check the list, then press Publish.'
    : `Nothing went online, because ${name} changed meanwhile. Check the list, then press Publish.`;

import { wordsOf } from '@goodboy/db/meetings';
import type { TeamChannel } from '../rows/teamSnapshot';

type Params = {
  readonly channel: Pick<TeamChannel, 'name'>;
  readonly channelName: string;
};

type NameParams = { readonly text: string };

const plainNameOf = ({ text }: NameParams): string => wordsOf({ text }).join('');

export const isChannelNamed = ({ channel, channelName }: Params): boolean =>
  plainNameOf({ text: channel.name }).includes(plainNameOf({ text: channelName }));

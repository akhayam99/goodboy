import { cutText } from '../../../shared/utils/maskSecrets/cutText';
import { maskKeys } from '../../../shared/utils/maskSecrets/maskKeys';
import { maskMailSecrets } from '../../../shared/utils/maskSecrets/maskMailSecrets';
import { slackPlainTextOf } from '../../integrations/slack/slackPlainTextOf';
import { withoutCode } from '../work/withoutCode';

type Params = {
  readonly text: string;
};

const MAX_ONE = 240;
const QUOTED_REST = /^[ \t]*(?:&gt;|>){3}[\s\S]*/m;
const QUOTED_LINE = /^[ \t]*(?:&gt;|>).*$/gm;
const PERSON = /<@[^<>\n]*>/g;
const CHANNEL = /<#[^<>\n]*>/g;
const GROUP = /<![^<>\n]*>/g;
const LINK = /<[^<>\n]*>/g;
const NOT_WORDS = /[@#](?:name|channel|group)|\(link\)|:[\w+-]+:/g;
const WORD = /\p{L}{2}/u;

export const ownWordsOf = ({ text }: Params): string | null => {
  const own = withoutCode({ text: maskKeys({ text }) })
    .replace(QUOTED_REST, '')
    .replace(QUOTED_LINE, '')
    .replace(PERSON, '@name')
    .replace(CHANNEL, '#channel')
    .replace(GROUP, '@group')
    .replace(LINK, '(link)');
  const plain = slackPlainTextOf({ text: own, maxLength: MAX_ONE * 2 });
  const words = cutText({ text: maskMailSecrets({ text: plain }), max: MAX_ONE });
  return WORD.test(words.replace(NOT_WORDS, '')) ? words : null;
};

import { cutText } from '@goodboy/core/voice';
import { maskKnownSecrets } from '../../../shared/utils/maskKnownSecrets';

type Params = {
  readonly text: string;
  readonly max: number;
};

const MAX_READ = 20_000;

export const taskTextOf = ({ text, max }: Params): string =>
  cutText({ text: maskKnownSecrets({ text: text.slice(0, MAX_READ) }), max });

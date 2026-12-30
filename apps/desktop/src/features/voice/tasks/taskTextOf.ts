import { cutText } from '@goodboy/core/voice';
import { maskReadKeys } from '../../../shared/utils/maskSecrets/maskReadKeys';

type Params = {
  readonly text: string;
  readonly max: number;
};

export const taskTextOf = ({ text, max }: Params): string =>
  cutText({ text: maskReadKeys({ text }), max });

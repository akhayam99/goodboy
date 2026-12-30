import { cutText } from '../../../shared/utils/maskSecrets/cutText';

type Params = { readonly label: string };

const MAX = 28;

export const shortLookLabelOf = ({ label }: Params): string =>
  label.length <= MAX ? label : `${cutText({ text: label, max: MAX - 1 })}\u2026`;

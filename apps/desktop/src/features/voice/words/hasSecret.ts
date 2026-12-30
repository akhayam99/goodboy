import { findSecretMatches } from '@goodboy/core/secret-scan';
import { redactSecrets } from '../../../shared/utils/redactSecrets';

type Params = {
  readonly text: string;
};

export const hasSecret = ({ text }: Params): boolean =>
  findSecretMatches({ text }).length > 0 || redactSecrets({ text }) !== text;

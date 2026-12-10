import { START_KIND_COPY } from '../../startKind/startKindCopy';

type Params = {
  readonly text: string;
  readonly defaultText: string;
  readonly workspaceName: string;
};

export type HintState = {
  readonly isSet: boolean;
  readonly isCustom: boolean;
  readonly status: string | null;
  readonly label: string;
};

const COPY = START_KIND_COPY.guidance;

export const hintStateOf = ({ text, defaultText, workspaceName }: Params): HintState => {
  const isSet = text.trim() !== '';
  const isCustom = text.trim() !== defaultText.trim();
  const state = isSet ? COPY.isSet : COPY.isNone;
  if (!isCustom) {
    return {
      isSet,
      isCustom,
      status: isSet ? COPY.sameAsDefault : null,
      label: isSet
        ? `${COPY.label}: ${state}, ${COPY.defaultSource({ name: workspaceName })}`
        : `${COPY.label}: ${state}`,
    };
  }
  return {
    isSet,
    isCustom,
    status: isSet ? COPY.custom : COPY.off,
    label: `${COPY.label}: ${state}, this run`,
  };
};

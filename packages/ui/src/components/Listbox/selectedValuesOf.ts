import type { ListboxProps } from '.';
import type { ListboxValue } from './listboxTypes';

const NO_VALUES: ReadonlyArray<never> = [];

type Params<T extends ListboxValue> = {
  readonly props: ListboxProps<T>;
};

export const selectedValuesOf = <T extends ListboxValue>({
  props,
}: Params<T>): ReadonlyArray<T> => {
  if (props.multiple === true) {
    return props.value;
  }
  return props.value === null ? NO_VALUES : [props.value];
};

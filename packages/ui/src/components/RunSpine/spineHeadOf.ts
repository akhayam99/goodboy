type HeadParams = {
  readonly list: HTMLElement;
  readonly id: string;
};

export const spineHeadOf = ({ list, id }: HeadParams) =>
  Array.from(list.querySelectorAll<HTMLElement>('[data-spine-head]')).find(
    (head) => head.dataset.spineHead === id,
  ) ?? null;

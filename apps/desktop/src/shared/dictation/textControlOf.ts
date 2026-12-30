type Params = {
  readonly element: Element | null;
};

export const textControlOf = ({
  element,
}: Params): HTMLInputElement | HTMLTextAreaElement | null => {
  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
    return element;
  }
  return null;
};

type Params = {
  readonly element: HTMLElement;
};

const isSearch = ({ element }: Params): boolean =>
  element.getAttribute('type') === 'search' || element.getAttribute('role') === 'combobox';

export const sendBoxOf = ({ element }: Params): HTMLElement | null => {
  if (isSearch({ element })) {
    return null;
  }
  if (element instanceof HTMLInputElement && element.form !== null) {
    return element.form;
  }
  let box = element.parentElement;
  while (box !== null && box !== document.body && box.querySelector('button') === null) {
    box = box.parentElement;
  }
  return box === document.body ? null : box;
};

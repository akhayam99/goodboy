type Params = {
  readonly root: Document;
};

const NEEDS_YOU = '[data-overview-section="needs-you"]';

export const releasePointerHold = ({ root }: Params): void => {
  root
    .querySelector(NEEDS_YOU)
    ?.dispatchEvent(new MouseEvent('pointerout', { bubbles: true, relatedTarget: root.body }));
};

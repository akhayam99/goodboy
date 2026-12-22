import { paneGuttersOf, paneRectsOf, type PaneNode, type PaneRect } from '@goodboy/ui';
import { stageGutterKeyOf } from './stageGutterKeyOf';

type Params = {
  readonly root: HTMLElement;
  readonly tree: PaneNode;
  readonly width: number;
  readonly height: number;
};

type PlaceParams = {
  readonly element: HTMLElement | undefined;
  readonly rect: PaneRect;
};

type FindParams = {
  readonly root: HTMLElement;
  readonly selector: string;
  readonly key: 'paneCell' | 'paneGuest' | 'paneGutter';
  readonly id: string;
};

const placeAt = ({ element, rect }: PlaceParams): void => {
  if (element === undefined) {
    return;
  }
  element.style.left = `${rect.x}px`;
  element.style.top = `${rect.y}px`;
  element.style.width = `${rect.width}px`;
  element.style.height = `${rect.height}px`;
};

const findBy = ({ root, selector, key, id }: FindParams): HTMLElement | undefined =>
  Array.from(root.querySelectorAll<HTMLElement>(selector)).find(
    (element) => element.dataset[key] === id,
  );

export const writeStageGutterLive = ({ root, tree, width, height }: Params): void => {
  paneRectsOf({ tree, width, height }).forEach((rect) => {
    placeAt({
      rect,
      element: rect.isTool
        ? findBy({ root, selector: '[data-pane-guest]', key: 'paneGuest', id: rect.id })
        : findBy({ root, selector: '[data-pane-cell]', key: 'paneCell', id: rect.id }),
    });
  });
  paneGuttersOf({ tree, width, height }).forEach((gutter) => {
    placeAt({
      rect: gutter.rect,
      element: findBy({
        root,
        selector: '[data-pane-gutter]',
        key: 'paneGutter',
        id: stageGutterKeyOf({ gutter }),
      }),
    });
  });
};

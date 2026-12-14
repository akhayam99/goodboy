export type SheetEdge = 'wrapped' | 'flush' | 'pushed';

export type ResizeActivity = 'idle' | 'hover' | 'drag';

export const SHEET_CLASSES: Readonly<Record<SheetEdge, string>> = {
  wrapped:
    'material-sheet rounded-l-frame border border-r-0 border-frame-edge motion-safe:transition-colors motion-safe:duration-quick motion-safe:ease-enter data-[left-resize=hover]:border-l-border data-[left-resize=drag]:border-l-border',
  flush: 'border-y border-frame-edge',
  pushed:
    'material-sheet rounded-frame border border-frame-edge motion-safe:transition-colors motion-safe:duration-quick motion-safe:ease-enter data-[left-resize=hover]:border-l-border data-[left-resize=drag]:border-l-border',
};

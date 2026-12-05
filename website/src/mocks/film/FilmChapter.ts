export type FilmChapter = {
  readonly id:
    | 'tour'
    | 'task'
    | 'workspace'
    | 'worktrees'
    | 'agents'
    | 'context'
    | 'review'
    | 'pull-request'
    | 'comments'
    | 'checks'
    | 'merge'
    | 'cleanup';
  readonly heading: string;
  readonly lead: string;
  readonly enter: string;
  readonly leave: string;
};

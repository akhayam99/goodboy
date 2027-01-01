# Forms and comments

> **Read this when** you build a form, a field error or a box that writes a
> comment. **Not for** the controls in it (see [controls.md](controls.md)).

## Where a form opens

A form opens where you clicked. One placement rule for every inline form:

| The form acts on             | It opens                                                                   |
| ---------------------------- | -------------------------------------------------------------------------- |
| a line or a block            | inline under it, across the whole code width (both halves in a split diff) |
| a row                        | inside the row                                                             |
| a section                    | in the section body, under its header                                      |
| the page                     | in the header's action zone, or an anchored panel under the primary        |
| a selection                  | a bar at the bottom of the collection; the panel in the detail column      |
| an object of another surface | the right drawer, never a navigation                                       |

Every opening form scrolls itself into view (`block: 'nearest'`), takes focus,
and gives focus back to its trigger when it closes, saved or cancelled: a diff
line composer returns to its gutter number, a file composer to Comment on
file, a plan block composer to its comment button. Ask agent on a diff line
opens that agent's conversation in the `transcript` drawer with the quote in
its field; the diff stays. A split diff needs 880px for its code: under that it
draws unified with the Split segment disabled (tooltip `Needs 880px`), and the
choice comes back with room.

## Comment composer and replies

One entry box writes every comment: a reply on a diff thread, a note, a plan
comment, a review draft edit, the resolver's reply and its hint. It is
`CommentComposer` in `apps/desktop/src/shared/components/CommentComposer`, a
document field (`PromptField`, ⌘↵ saves) with **Cancel** (ghost), an optional
**Ask agent** (`secondary`), and the one primary last. A feature keeps only its
words and its state: the label, the submit label, the value, and what to do with
`onSubmit({ body })`. The body is trimmed, and an empty one is refused unless
the caller says an empty body is allowed.

- **Esc** closes the composer through the escape stack (`useEscapeLayer`), so a
  drawer under it stays open. A composer never reads the key itself.
- **Busy** is held by the shell while `onSubmit` returns a promise, or by the
  caller through `isBusy`. **Error** is the caller's text, shown in an alert
  under the field; the draft stays.
- **Frame** is the caller's `className`: a thread reply on a diff sits in a
  full-border card, never in a side rail on a rounded box.

Replies under a comment are one `ThreadReplies` in
`apps/desktop/src/shared/components/ThreadReplies`: `mode="collapsed"` is one
line per reply (author and first line), `mode="full"` shows author, age and body
and folds to a count above two replies. A rail on the left (`border-l` with an
inner `pl-3`) marks the nesting, and the parent's gap spaces it.

## Form actions

Every form, creation and edit flow ends the way the new workflow form does
(session Overview, Workflows, Create): a page title, one big input card,
segmented choices with a one-line explanation, options as quiet pill selects,
and then the action row inline at the end of the content. One primitive carries
it:

- **`FormActions`** is the action row. `leading` holds the quiet options or the
  status line on the left (Starts, Run on its own, Limit, routing, an error with
  `role="alert"`). A job that runs longer than a few seconds shows its status
  inside the input card, never in this row: the create form's card holds
  Scribe's running dot, seconds and `Stop` in its bottom row, and the actions
  stay inline at the end of the content with no bar. The children sit
  right-aligned in order: secondary first (Discard, Cancel, Back as `ghost` with
  `text-muted-foreground`), alternates as `secondary`, and the one primary last.
  `reason` puts the disabled primary's explanation under the buttons and pairs
  with the primary's `aria-describedby` through `reasonId`; `error` does the
  same for a failure: the cause in default text after a 14px danger glyph (never
  a red sentence), and the caller relabels the primary "Retry" while the draft
  stays. Leading holds the options (Model, Limit, Stops, Starts); trailing is
  "Discard" (ghost) then the primary, and an empty estimate slot collapses so
  Discard always touches the primary.
- **`FieldError`** is the error of one field, under it: the same 14px danger
  glyph and the cause in default text, `role="alert"`, drawing nothing while
  there is no error. `fieldErrorAriaOf({ id, error })` gives the field its
  `aria-invalid` and its `aria-describedby` pointing at the error, so the two
  never drift. `?scene=field-error` shows a branch template with an open brace.

Buttons are `md` on a page and `sm` inside a popover, a drawer or a card. The
row sits right after the last block: inside a popover it is the end of the
popover's content, inside a dialog the end of the body, in a card the last
child.

There is no footer bar for actions. The one footer is window chrome:
`AppFooterBar` holds the tools at the bottom right, full window width, and
nothing else. A form never pins its actions under the content with a `Divider`,
a `border-t`, a `<footer>`, or `PaneShell` `dock`. There is no `PopoverFooter`
and no `Dialog` `footer` slot. The `footer-cta-bar` rule in
`apps/desktop/src/__tests__/regressions/forbidden-patterns.test.ts` counts those
shapes per file and fails on a new one. The only pinned row left is a chat
composer (`dock={conversation.composer}`). A review surface that lives over a
long diff puts its submit at the end of the tab row instead (Write review's
Submit review, the diff lens notes), the way a code host puts Review changes at
the top.

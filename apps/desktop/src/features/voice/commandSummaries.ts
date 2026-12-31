import { isOffered } from '../../shared/platform/isOffered';
import { filesPlace } from '../../shared/platform/filesPlace';
import { isWindows } from '../../shared/platform/isWindows';

export const COMMAND_SUMMARIES: Readonly<Record<string, string>> = {
  'place.open': 'Open a named place in the app such as the calendar, tasks or home.',
  'nav.back':
    'Go one page back in navigation history: go back, a step back. The previous session is session.prev.',
  'nav.forward': 'Go forward to the next page in navigation history after going back.',
  'session.lens':
    'Show one named tab of a session: review, context, changes. To just open a session use session.open.',
  'settings.open': 'Open the settings page, optionally on a named section such as models.',
  'palette.open': 'Open Search or run to find or run anything.',
  'assistant.open': 'Open the Fido chat pane beside the page; it stays open until closed.',
  'search.run':
    'Search the app or the code for the spoken text, never a website: that is browser.open.',
  'nav.up': 'Go up from this page, to the page of the session it was opened from or to its parent.',
  'workspace.open': 'Switch to another workspace by name.',
  'session.nextNeedsYou':
    'Jump to the next session that waits on the user, when the words say waiting or needs me.',
  'session.next': 'Go to the next session in the list, whatever its state.',
  'session.prev':
    'Go to the previous session in the list: the previous one, back to the previous one.',
  'session.create':
    'Create an empty session on a project with an optional goal, without starting any agent.',
  'session.start':
    'Create a session and launch the Lead on a goal in words, which spends money. The project is optional.',
  'session.open':
    'Open a session by its name: open the webhook session. Never an issue key such as NW-42.',
  'session.rename': 'Change the title of a session.',
  'session.archive':
    'Archive a session, also right after merging it in the same sentence. Asks first when agents run.',
  'session.setLimit': 'Set the spending limit of a session in dollars.',
  'session.clearLimit': 'Remove the spending limit of a session.',
  'session.ask': 'Ask a question about a session and get an answer from Ask, sent to a model.',
  'session.writeFromWork':
    'Write the session title and goal from its linked issues; offered only with linked work.',
  'session.pin': "Pin a session to the top of the sidebar when it isn't pinned.",
  'session.unpin': 'Remove the pin from a pinned session.',
  'session.restore': 'Bring an archived session back from the archive.',
  'session.delete': 'Delete a session for good after confirmation.',
  'session.markRead': 'Mark a session as read; offered only when it has unread activity.',
  'session.markUnread': 'Mark a session as unread; offered only when it is read and can be marked.',
  'session.stopEverything':
    'Stop every agent at work in the workspace, in all its sessions: stop everything, stop all agents.',
  'session.stopAll':
    'Stop every running agent in a session; offered only while something is running.',
  'session.openBeside': 'Open a session next to the current one in a split view.',
  'session.diff':
    'Open the diff of a session: show me the changes. For the diff of this branch use mount.openDiff.',
  'session.refresh': 'Reload a session from disk and git to resync its state.',
  'session.maximize':
    'Full screen for a session: it fills the stage; offered when it is on stage and not maximized.',
  'session.closePane': 'Close this pane of the split stage, without archiving its session.',
  'session.moveLeft': 'Move a session pane to the left on the stage.',
  'session.moveRight': 'Move a session pane to the right on the stage.',
  'session.moveAbove': 'Move a session pane to the top row on the stage.',
  'session.moveBelow': 'Move a session pane to the bottom row on the stage.',
  'session.cleanUpMerged':
    'Remove the folders and local branches of merged branches in a session, after confirmation.',
  'session.rebaseAll':
    'Rebase all branches of one session, on screen or named. With neither, use the ask tool: which session.',
  'session.abortRebaseAll':
    'Stop the rebase of all branches of a session: only when the words say all.',
  'session.editor':
    'Open the whole session folder in the code editor; for one worktree use worktree.editor.',
  'session.terminalApp':
    'Open the session folder in the external terminal app, not the built-in terminal.',
  'session.openWorktreeTerminal':
    'Open a built-in terminal tab inside a worktree folder of a session.',
  'session.linkIssue': 'Open the overview of a session to link an issue or task to it.',
  'lead.send':
    'Message the Lead of a session, after a yes. A commit is asked this way: the app never commits.',
  'lead.answer': 'Answer a question the Lead asked in a session.',
  'lead.allow':
    'Give the ok to what the Lead asks to run, after confirmation. Leave request out unless several wait.',
  'lead.deny':
    'Deny the pending permission request of the Lead, with an optional reason for the agent.',
  'lead.stop': 'Stop the Lead of a session; it can be resumed afterwards.',
  'lead.continue': 'Tell the Lead of a session to carry on, go ahead or resume after it stopped.',
  'lead.raiseBudget': 'Raise the spending limit of the Lead run to a higher dollar amount.',
  'plan.approve':
    'Approve the plan of the Lead, when the words say plan. The ok to run something is lead.allow.',
  'plan.requestChanges':
    'Send the Lead a request to change its pending plan instead of approving it.',
  'agent.moveToAuto':
    'Hand an agent over to the Lead so the Lead runs it; offered only when it can move.',
  'agent.open':
    'Open an agent and what it writes, by its role: the reviewer. The Lead is {"spoken":"the lead"}.',
  'agent.stop': 'Stop an agent that is working on a turn right now.',
  'agent.continue': 'Resume an agent that stopped while working.',
  'agent.message':
    'Send a message to an agent, after confirmation; not for closed or adopted agents.',
  'agent.model': 'Switch the model of an agent, for example to a stronger or cheaper one.',
  'agent.rename': 'Change the display name of an agent.',
  'question.open': 'Open a pending Lead question in a session.',
  'question.openAsker': 'Open the agent that asked a question: who asked it.',
  'agent.changes': 'Open the list of files an agent changed.',
  'agent.done': 'Mark an agent as done, or the Lead as finished: it stops waiting on the person.',
  'agent.reopen': 'Reopen or reactivate an agent that was closed.',
  'agent.delete': 'Delete an agent and its transcript after confirmation.',
  'agent.detachFromAuto':
    'Take an agent back from the Lead so the user drives it; offered only when the Lead adopted it.',
  'terminal.open':
    'Open the built-in terminal: "open the terminal and run the tests" is this call, then script.run.',
  'terminal.newTab':
    'Open a new terminal tab where the user looks: the workspace terminal in front, else a session.',
  'script.run': 'Run a saved project script such as tests or build in the terminal of a session.',
  'terminal.run':
    'Run a spoken shell command in the terminal; asks first. Updating projects is project.updateMain.',
  'terminal.press':
    'Answer yes (y) or no (n), or press a digit, enter, esc, tab, space, arrow or ctrl c in a terminal.',
  'terminal.answer':
    'Type a word and Enter where a program waits; asks first. For yes or no: terminal.press.',
  'project.describe': 'Set the short description of a project. The text is what to write.',
  'project.updateMain':
    'Pull main for one project, or for all with no project given: update all my projects. Never forces.',
  'diff.openFile': 'Open the diff of one changed file of a session by its spoken name.',
  'diff.nextFile': 'Open the next changed file after the file diff on screen.',
  'diff.prevFile': 'Open the previous changed file before the file diff on screen.',
  'help.ask': 'Answer with what the user can say on the page in front, from the command map.',
  'script.stop': 'Stop a running project script in the terminal of a session.',
  'terminal.showTab': 'Switch to a named terminal tab.',
  'terminal.closeTab': 'Close a terminal tab.',
  'terminal.renameTab': 'Change the title of a terminal tab.',
  'theme.set': 'Switch the app theme between light, dark or system.',
  'window.translucent': 'Make window surfaces translucent or solid.',
  'sidebar.toggle': 'Show or hide the sidebar.',
  'dock.open': isOffered({ thing: 'browserPane' })
    ? 'Show a dock panel as it is, such as monitoring or the browser, with no site named.'
    : 'Show a dock panel as it is, such as the terminal.',
  'dock.close': 'Close an open dock panel.',
  'dock.maximize': 'Make a dock panel fill the whole window area.',
  'zoom.in': 'Increase the interface zoom by one step.',
  'zoom.out': 'Decrease the interface zoom by one step.',
  'zoom.reset': 'Reset the interface zoom to its default, when no percentage is said.',
  'zoom.set': `Set the interface zoom to a percentage${isOffered({ thing: 'talking' }) ? ' said aloud' : ''}, 100 included.`,
  'help.toggle': 'Open or close the help panel.',
  'innerColumn.toggle': 'Show or hide the inner column of the current page.',
  'menu.resetPanels': 'Reset the panel layout of the window to its default.',
  'pullRequest.create':
    'Open a new, empty pull request form to fill by hand: open a new pull request.',
  'pullRequest.merge': 'Merge an open pull request now with a chosen method, after confirmation.',
  'pullRequest.mergeWhenGreen':
    'Turn on auto-merge so an open pull request merges once its checks pass.',
  'pullRequest.cancelAutoMerge': 'Turn off auto-merge on a pull request that has it on.',
  'mail.draftReply':
    'Write a draft answer to a mail from what they want to say; it shows on the Mail page and is never sent.',
  'mail.refresh': 'Read the mailboxes again now.',
  'list.ask':
    'Ask about the Slack thread or mail open now. Only when told to ask (chiedi se), never of the Lead.',
  'list.look':
    'Look for the cause of a bug, in the code, from the Slack thread open now. Only reads.',
  'team.draftReply':
    'Write a draft reply in a Slack thread from what they want to say; it shows in the thread and is never sent.',
  'pullRequest.markReady': 'Mark a draft pull request as ready for review.',
  'pullRequest.convertToDraft': 'Turn an open pull request of your own back into a draft.',
  'pullRequest.close': 'Close an open pull request of your own without merging it.',
  'pullRequest.reopen': 'Reopen a pull request that was closed without merging.',
  'pullRequest.openOnGithub': 'Open the pull request on its host website such as GitHub.',
  'pullRequest.checkLog': 'Open the log of the checks, the failing ones when any fail.',
  'pullRequest.writeReview':
    'Start writing your own review of someone else pull request: begin a review.',
  'pullRequest.editDetails':
    'Open the editor for the title and description of a live pull request.',
  'pullRequest.requestReview': 'Ask a reviewer to review a live pull request: request a review.',
  'pullRequest.remindWhenGreen':
    'Remind when a pull request or its CI is green: remind me when CI is green.',
  'review.push': 'Push the accepted review replies to the pull request comments on the host.',
  'review.postNotes': 'Move the diff notes of a session into a pull request review.',
  'writeReview.submit': 'Submit the review the user is writing on a pull request.',
  'writeReview.discard':
    'Delete the review you are writing: delete my review, bin it. After a yes.',
  'review.next': 'Open the next review comment in a session: next comment.',
  'review.previous': 'Open the previous review comment in a session: previous comment.',
  'reviewComment.openInDiff':
    'Open a review comment at its place in the changes; offered when it has a file path.',
  'reviewComment.transcript':
    'Open the transcript, the log of what the agent did, of the run fixing a comment.',
  'reviewComment.openOnGithub': 'Open a review comment on its host website such as GitHub.',
  'reviewComment.recheck':
    'Check again whether a comment is already fixed on the remote, when its fix is missing.',
  'reviewComment.fixAgain':
    'Set up a new agent fix for a comment whose fix went missing from the remote.',
  'reviewComment.addHint': 'Add a hint to a new fix when the previous one should be redone.',
  'reviewComment.fixAnyway':
    'Fix a comment anyway: drop the fix found elsewhere, or switch a reply-only comment to an agent fix.',
  'reviewComment.resolve':
    'Resolve a comment: reply and resolve, close by replying, or resolve only after you replied.',
  'reviewComment.openCommit': 'Open the commit found elsewhere that seems to fix the comment.',
  'reviewComment.answer':
    'Answer the question asked in a comment: reply to the question in the comment.',
  'reviewComment.accept':
    'Accept or approve the suggested reply of the review comment open on screen.',
  'reviewComment.keepDraft':
    'Keep the old draft after the comment changed; offered when the draft is outdated.',
  'reviewComment.edit': 'Edit the draft of a comment, or redraft it when outdated or failed.',
  'reviewComment.anotherModel': 'Retry a failed comment fix with a different model.',
  'reviewComment.editReply': 'Edit the reply text of a comment before it is posted.',
  'reviewComment.rewriteReply':
    'Ask for a new reply to a reply-only comment, offered when the draft is ready.',
  'reviewComment.replyOnly':
    'Drop the proposed code change so the comment gets a reply only; offered when it had a fix.',
  'reviewComment.postReplyNow':
    'Publish a reply-only comment to the host now, or retry a failed post.',
  'reviewComment.reply':
    'Write your own reply to a comment. For a question asked in it use reviewComment.answer.',
  'reviewComment.skip': 'Skip a comment for now and move on; can be undone.',
  'reviewComment.undo': 'Undo an accepted, replied or skipped decision and bring the comment back.',
  'reviewComment.stop': 'Stop the agent that is drafting a fix for a comment.',
  'reviewComment.resolveNoReply':
    'Close a comment with no reply at all: resolve it without replying.',
  'reviewComment.openRun': 'Open the Lead run that handles a comment, not its transcript.',
  'reviewComment.startRun': 'Open the form to start a Lead run for a comment that has no fix yet.',
  'reviewComment.retryFix':
    'Run the failed comment fix again with the same setup, which spends money.',
  'reviewComment.startOver':
    'Discard the failed attempt and start the comment fix from scratch, which spends money.',
  'reviewComment.draft': 'Set up an agent fix for a new comment so it drafts a change and reply.',
  'reviewComment.addToRun': 'Add a comment to an existing Lead run, after confirmation.',
  'reviewComment.resolveRunNote': 'Close the diff note once the Lead run finished fixing it.',
  'reviewComment.replyFromRun':
    'Post the reply written by the finished Lead run to the host, after confirmation.',
  'reviewComment.reopenRunNote': 'Reopen a diff note that was closed after a run finished.',
  'reviewComment.keepOpen':
    'Keep a comment open after its Lead run finished, without posting anything.',
  'reviewComment.sendChangeToRun':
    'Send the edited comment text to the Lead run that is already working on it.',
  'reviewComment.keepRunAsIs':
    'Ignore the changed comment text and let the running Lead run carry on unchanged.',
  'diff.continueRebase':
    'Open the terminal on the branch to finish a rebase that stopped on conflicts.',
  'diff.push':
    'Push, whatever is named: push it, push the branch, push the changes of a session. After a yes.',
  'diff.changeBase':
    'Open the picker of another base branch: rebase on another base, switch base. Never ask which.',
  'diff.restoreBackup': 'Show previous versions of the branch saved before history rewrites.',
  'diff.removeWorktree':
    'Remove the worktree folder of a branch whose pull request is merged, after confirmation.',
  'diff.archiveSession':
    'Archive a session whose pull request was merged before now: it is merged, archive it.',
  'worktree.reveal': 'Show the worktree folder in the file manager.',
  'worktree.editor':
    'Open one worktree from storage in the code editor; for a session folder use session.editor.',
  'worktree.terminalApp': 'Open the worktree folder in the external terminal app.',
  'worktree.keepDays': 'Protect an unused worktree from cleanup for thirty days.',
  'worktree.keep': 'Protect an unused worktree from cleanup until the user lets go.',
  'worktree.stopKeeping': 'Let an unused, kept worktree be cleaned up again.',
  'worktree.remove':
    'Delete the worktree folder from disk after confirmation; offered when removal is possible.',
  'worktree.learn':
    'Open the page about worktrees: how do worktrees work. Run it, never explain it yourself.',
  'branch.openSession': 'Open the session that owns a project branch.',
  'branch.delete': 'Delete a project branch after confirmation.',
  'reportAction.addTodo':
    'Put an action of the open meeting report on my todos: the words say action or action item.',
  'reportAction.startSession': 'Start a new session from an action item of a meeting report.',
  'ask.myTasks': 'Answer: which open tasks are assigned to the user.',
  'ask.needsMe': 'Answer: what is waiting on the user right now.',
  'ask.nextMove':
    'Answer: the one thing to do next, from the sessions that wait, the reviews asked and the projects behind main.',
  'ask.status':
    'How far a named session, project, issue or branch is. No look first. gloss is the name put into English.',
  'ask.prChecks': 'Answer: the open pull requests and whether their checks are passing.',
  'ask.running': 'Answer: which agents and runs are running now.',
  'ask.today': 'Answer: what is on the schedule today.',
  'ask.budget': 'Answer: how much was spent and how much budget is left.',
  'ask.happened': 'Answer: what was merged, stopped or done since the last day the user was here.',
  'home.next': 'On Home, show the next request that waits: next request.',
  'home.previous': 'On Home, show the request before this one: previous request.',
  'home.read': 'On Home, read the open request aloud: read me the request.',
  'home.answer':
    'On Home, answer the open question with one of the answers on its card, by its number from 1.',
  'ask.lastChange': 'Answer: what changed most recently, or what an agent changed last.',
  'captureLine.edit': 'Rewrite the text of a captured reminder or note line.',
  'captureLine.startSession':
    'Start a session from a captured reminder; not for notes, and only in the current workspace.',
  'captureLine.stopRepeat': 'Stop a reminder from repeating. The note and one last reminder stay.',
  'captureLine.delete': 'Delete a captured reminder or note line after confirmation.',
  'doneLane.archiveAll': 'Archive every session in the Done lane of the board after confirmation.',
  'doneLane.archiveOlder':
    'Archive only sessions in the Done lane older than seven days, after confirmation.',
  'record.star': 'Star or unstar an issue, by key or the one on screen, without opening it.',
  'record.refresh':
    'Reload an issue from its tool, by key or the one on screen: pull the latest for this task.',
  'record.adapted':
    'Run a named action such as close or assign on the issue that is open on screen.',
  'record.open':
    'Open an issue of the connected tracker by key or title, from anywhere: show me NW-42.',
  'record.openSession': 'Open the session that works on a tracker issue named by key.',
  'record.openInProvider':
    'Open any tracker issue on its own website; not a task linked on screen.',
  'planPart.open': 'Open one numbered part of a plan.',
  'planPart.agent': 'Open the agent that is working on one part of a plan.',
  'session.startRun': 'Start a new run in a session with a goal, optionally with a named workflow.',
  'session.effort': 'Set how hard the agents of a session think: higher or lower effort.',
  'sessions.markRead': 'Mark every session as read at once: mark everything as read.',
  'suggestion.run':
    'Run the next step the app suggests for a session, such as fixing failing checks.',
  'suggestion.notNow': 'Put the suggested next step of a session aside for now.',
  'suggestion.talkWithAuto':
    'Talk the suggested next step through with the Lead before running it.',
  'projectAsk.discard': 'Say no to the Lead asking to add a project, and start nothing.',
  'record.launch':
    'Start a new session for an issue or task by key or title: a session for NW-42. No project needed.',
  'chat.send': 'Send a message in a chat, a new one unless a chat is named.',
  'browser.open':
    'Open a website said by name or address, localhost:3000 too, also to sign in. search: words to search in it.',
  'project.newBranch':
    'Open one more branch of a project already in the session, in its own folder, named or not.',
  'project.detach': 'Remove a project from a session without deleting the project.',
  'chat.new': 'Start a new chat.',
  'chat.rename': 'Change the title of a chat.',
  'chat.pin': 'Pin a chat to the top of the list.',
  'chat.unpin': 'Remove the pin from a chat.',
  'chat.markRead': 'Mark a chat as read.',
  'chat.markUnread': 'Mark a chat as unread.',
  'chat.archive': 'Archive a chat: hide it from the list, it can come back.',
  'chat.delete': 'Delete a chat for good, trash it or throw it away, after confirmation.',
  'port.stop':
    'Stop what listens on a port, gently: close it, shut it down. For kill use port.forceStop.',
  'port.forceStop': 'Kill the process on a port by force: kill 3000, force stop, it is stuck.',
  'port.stopAll': 'Stop every process started by a session, after confirmation.',
  'port.editDescription': 'Change the label text of a pinned port.',
  'port.showCommand': 'Answer: show the command line of the process holding a port.',
  'port.openInBrowser':
    'Open, load or show a listening port named by its number, such as port 3000, in a browser tab.',
  'port.reveal': 'Show the folder of a port process in the file manager.',
  'port.goToSession': 'Open the session that owns a port.',
  'port.pin': 'Pin a port so it stays on top of the list.',
  'port.unpin': 'Unpin a pinned port.',
  'port.hide': 'Hide a port from the list.',
  'mount.push':
    'Send one branch up to origin, when the words are ship or send. For push use diff.push.',
  'mount.createDraft':
    'Create the pull request of this branch as a draft in one step: in draft, in bozza.',
  'mount.createPullRequest': 'Create or raise the pull request of this branch: opens its form.',
  'mount.rebase':
    'Rebase one branch on its base, also when a session is named: rebase the webhook session on main.',
  'mount.abortRebase':
    'Stop the rebase running on this branch: stop, cancel or back out the rebase. After a yes.',
  'mount.resolveRebaseWithAuto':
    'Send the conflicts of a stopped rebase to the Lead, or start one when there is none.',
  'mount.copySetupFiles':
    'Copy the env files and other setup files of the main checkout into a branch that exists.',
  'mount.close': 'Close a mounted branch and remove its worktree, after confirmation.',
  'mount.closeKeepFolder':
    'Close a mounted branch but leave its folder on disk, after confirmation.',
  'mount.cleanUp':
    'Delete the local branch and worktree of a mounted branch whose pull request merged.',
  'mount.forget': 'Remove a closed branch from the session, after confirmation.',
  'mount.removeGone':
    'Remove a branch that was deleted on the remote from the session, after confirmation.',
  'mount.reopen': 'Reopen a branch that was closed.',
  'mount.restoreBranch':
    'Bring back a closed or deleted branch: recreate this branch. Needs no look.',
  'mount.openPullRequest':
    'Go to the pull request of a branch that has one: the PR for this branch.',
  'mount.openDiff': 'Open the diff of a branch: the diff for this branch.',
  'mount.openReview': 'Open the review comments of a mounted branch; offered when some need work.',
  'mount.openTerminal': 'Open a built-in terminal in a mounted branch folder.',
  'mount.openInEditor':
    'Open a mounted branch folder in the code editor, optionally a chosen editor.',
  'mount.openInTerminalApp': 'Open a mounted branch folder in the external terminal app.',
  'mount.browseFiles': 'Browse the files of a mounted branch in the explore tab.',
  'mount.rewriteHistory':
    'Open the editor to rewrite the commits of a mounted branch; not once merged.',
  'mount.mergeOrder':
    'Show the order in which overlapping branches should merge, after confirmation.',
  'mount.putTaskOnBranch': 'Open the picker to link new work to a branch; it names no task.',
  'artifact.open':
    'Open a saved document such as a report, plan, runbook or wireframe by its name.',
  'artifact.openAgent': 'Open the agent that wrote a document or plan.',
  'artifact.edit': 'Open a plan or report for editing.',
  'artifact.regenerate': 'Regenerate a finished document from the same setup.',
  'artifact.runPlan': 'Start running an active saved plan, which spends money.',
  'artifact.runAgain': 'Run a plan again after it was used or replaced, which spends money.',
  'artifact.newVariant': 'Generate another variant of a wireframe, which spends money.',
  'artifact.restore': 'Bring a deleted document back from Recently deleted.',
  'artifact.delete': 'Move a document to Recently deleted, where it can be restored. Not for good.',
  'artifact.deletePermanently':
    'Erase a document for good, permanently, in one call, with no artifact.delete before it.',
  'artifact.saveSource': 'Save a copy of the document source to a chosen location.',
  'artifact.openInBrowser': 'Open the saved document file in the web browser.',
  'artifact.showInFinder': `Show a document, plan or report in ${filesPlace()}. For a file use exploreFile.reveal.`,
  'artifact.stop': 'Stop a document that an agent is still writing in a session.',
  'artifact.retry': 'Try again to write a document that never came out: try generating it again.',
  'exploreFile.openInEditor': 'Open the selected file in the code editor.',
  'exploreFile.reveal': `Show this file in ${isWindows() ? 'its folder' : 'Finder or its folder'}. For a document use artifact.showInFinder.`,
  'exploreFile.openInTerminalApp':
    'Open the selected folder in the external terminal app; only for folders.',
  'contextSlot.edit': 'Rewrite a context section of a session such as the goal or summary.',
  'contextSlot.versions': 'Show earlier versions of a context section of a session.',
  'contextSlot.visibility': 'Answer: who sees or reads a context section of a session.',
  'message.quote': 'Copy the last reply of an agent into the composer as a quote.',
  'newForm.report': 'Open the form to set up a new report on a session.',
  'newForm.wireframe': 'Open the form to set up a new wireframe on a session.',
  'planComments.discard': 'Drop the unsent comments written on a plan, after confirmation.',
  'provider.check': 'Check the connection of an AI provider again.',
  'provider.reauth': 'Sign in again to an AI provider; offered only when it supports re-auth.',
  'provider.disconnect': 'Sign out of an AI provider after confirmation.',
  'integration.check': 'Check the connection of a work tool again for this workspace.',
  'integration.disconnect':
    'Remove the connection of a work tool from this workspace, after confirmation.',
  'integration.openTasks':
    'Open the task list of a connected work tool named by its name: what is in it.',
  'menu.newWorkspace': 'Open the form to create a workspace.',
  'menu.reportBug': 'Open the bug report form.',
  'menu.checkForUpdates': 'Check whether a new app version is available.',
  'menu.reloadApp': 'Reload the whole app window after confirmation.',
  'browser.nextTab': 'Switch to the next tab in the browser panel.',
  'browser.prevTab': 'Switch to the previous tab in the browser panel.',
  'browser.closeTab': 'Close the browser tab on screen, pinned or not, without showing it first.',
  'browser.reopenTab': 'Reopen the browser tab closed last.',
  'browser.openLink':
    'Open a link, video or result on the browser page, by its position or its words.',
  'browser.clearSite':
    'Clear the cookies and data of one site in the browser, to sign out or log in again.',
  'browser.pin': 'Pin or unpin the current browser tab.',
  'browser.reload': 'Reload the page in the browser panel of the session.',
  'browser.back': 'Go back one page in the browser panel; not app navigation.',
  'browser.forward': 'Go forward one page in the browser panel; not app navigation.',
  'watch.create':
    'Tell when checks pass or fail, or a pull request, session or agent changes. Then: open it or ask to merge.',
  'watch.stop': 'Stop watching one thing, or everything that is being watched.',
  'board.filter': 'Show only the cards of a named project on the board.',
  'board.clearFilter': 'Remove the board filter and show every card again.',
  'reminder.create':
    'Create a reminder at a spoken time, such as remind me at three to call Robin.',
  'setting.set':
    'Change a setting that has fixed choices or an on and off switch, such as the theme or a default model.',
  'browser.allTabs': 'List every browser tab of this workspace, grouped by session.',
  'browser.showTab':
    'Find a browser tab by the words of its title or address and show it, only when asked to show.',
  'browser.takeBack': 'Take the lent browser tab back from the Lead.',
  'browserTab.sendToAgent':
    'Add the current browser page to the agent message, after confirmation.',
  'calendar.today': 'Jump the calendar to today.',
  'calendar.next':
    'Move the calendar forward by one period from any page: next week, the week after.',
  'calendar.previous':
    'Move the calendar back by one period from any page: back one week, the week before.',
  'calendar.view': 'Switch the calendar to the day or the week. It has no month view.',
  'capture.add': 'Jot down a new note or reminder without an hour. Not for an action of a meeting.',
  'reminder.open': 'Open a reminder.',
  'reminder.snoozeHour': 'Snooze a reminder for one hour.',
  'reminder.snoozeTomorrow': 'Snooze a reminder until tomorrow.',
  'reminder.markDone': 'Mark a reminder as done.',
  'meeting.delete': 'Delete a meeting transcript after confirmation.',
  'meeting.merge': 'Merge a meeting transcript into an earlier meeting after confirmation.',
  'notification.open': 'Open the place a notification points to.',
  'notification.markRead': 'Mark an unread notification as read.',
  'notification.markUnread': 'Mark a read notification as unread.',
  'notification.report': 'Open the bug report form filled with the error of a notification.',
  'notification.delete': 'Delete one notification after confirmation.',
  'notifications.markAllRead':
    'Mark every notification as read: all notifications read, everything read.',
  'notifications.deleteAll': 'Delete every notification after confirmation.',
  'task.open': 'Open a task linked to this session, by its key: open task HAR-42.',
  'task.openInTracker':
    'Open a task linked to the session on its tracker website; its key is listed on screen as a linked task.',
  'task.moveTo': 'Move a linked task named by key to another branch: put NW-42 on branch X.',
  'task.takeOff': 'Take a task off its branch while keeping it linked to the session.',
  'task.unlink': 'Unlink a task from the session.',
  'taskList.refresh': 'Reload the task list from the connected tools.',
  'savedCommand.delete': 'Delete a saved terminal command after confirmation.',
  'terminalTab.sendLastOutput': 'Send the last terminal output to the agent, after confirmation.',
  'terminalTab.splitDown': 'Split the focused shell into a new panel under it.',
  'terminalTab.splitRight': 'Split the focused shell into a new panel on the right.',
  'app.close': 'Close whatever is in front, like the escape key: close the top one. Needs no look.',
  'app.undo': 'Undo the last change in the app; offered only when something can be undone.',
  'voice.clear':
    'Clear the conversation with Fido, or Goodboy, in this workspace after confirmation.',
  'ask.reset': 'Clear the Ask conversation of a session and start a new one.',
};

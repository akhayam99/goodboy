# Permission rules on Windows

> **Read this when** you change how a rule, a path or a command is read on
> Windows. **Not for** macOS and Linux, see [permissions.md](../permissions.md).

[permissions.md](../permissions.md) holds the rules of a Mac and of Linux.
The page reads an ask through `askReader()` (`shared/platform/askReader.ts`),
which picks the reading of this system from `askReaderOf`. A lint rule keeps it
the only way in. On Windows an ask is read like this:

- **Two shells.** `commandToolOf` names `Bash` and `PowerShell` there, and an
  ask of either reads as a command. An allow belongs to one tool. A deny or an
  ask rule holds in both, whichever one it names (`holdsCommand`, and
  `deny_list` for the CLI).
- **A deny reads the whole line.** It holds when any command of the line fits
  it, with and without its redirects, and `make *` holds for `make` alone too.
  The lines after a here-document's first are not read. The program counts under
  any spelling: a deny on `git push` holds for `git.exe push` and for its whole
  path, and the CLI is told about `git.exe` too (`exe_twin_of`).
- **One place, every spelling.** `rulePathOf` resolves a path before it is
  compared: `C:\work\a\..\b` is `//c/work/b`, in any case. A share, a stream, a
  relative path, a path with no drive (`/work`, `askedPlaceOf`), a short name
  (`SECRET~1`) or a part that ends in a dot names no plain place, so it matches
  no allow. While its tool has a deny on a path, that call is recorded as denied
  (`holdsUnplacedPath`). A plain name inside the folder of the run (`src`) is
  left to the other rules (`isPlainRelativePath`).
- **Fewer rules to save.** None for a program that can run any other, such as
  `cmd`, `pwsh`, `git-bash` or `rundll32`, by name or by path, under any ending
  (`withoutProgramEnding`) and in any case. None for a program with a space in
  its path, or for words that hold a variable, a chain or a redirect
  (`ruleRefusalOf`). A PowerShell command has to be plain as a whole
  (`isPlainPowerShell`). The app's own tool is known in any spelling, and only
  one verb of it can be saved.
- **An ask that names no place.** When the command, the file or the folder can't
  be read, no rule is offered, and an allow covers that whole call and nothing
  more. The whole disk (`C:\`) counts as no folder.

on run argv
	set mark to item 1 of argv
	set most to (item 4 of argv) as integer
	set textMost to (item 5 of argv) as integer
	set out to {}
	with timeout of 25 seconds
		tell application "Mail"
			set box to mailbox (item 3 of argv) of (account id (item 2 of argv))
			repeat with place from 6 to count of argv
				set wanted to item place of argv
				try
					set m to «class mssg» id (wanted as integer) of box
					set size to message size of m
					if size ≤ most then
						set end of out to wanted & mark & "f" & "source" & mark & "f" & (source of m)
					else
						set body to ""
						try
							set body to (content of m) as text
							if (length of body) > textMost then set body to text 1 thru textMost of body
						end try
						set files to ""
						try
							repeat with f in (every mail attachment of m)
								set files to files & mark & "f" & (name of f)
							end repeat
						end try
						set end of out to wanted & mark & "f" & "parts" & mark & "f" & (all headers of m) & mark & "f" & body & files
					end if
				on error number problem
					if problem is -1743 or problem is -600 or problem is -609 or problem is -1712 then error number problem
				end try
			end repeat
		end tell
	end timeout
	set AppleScript's text item delimiters to mark & "r"
	return out as text
end run

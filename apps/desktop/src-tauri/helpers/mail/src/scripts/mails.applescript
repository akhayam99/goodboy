on run argv
	set mark to item 1 of argv
	set most to (item 4 of argv) as integer
	set out to {}
	set startedAt to current date
	tell application id "com.apple.mail"
		set box to mailbox (item 3 of argv) of (account id (item 2 of argv))
		repeat with place from 6 to count of argv
			if (current date) - startedAt > 12 then exit repeat
			set wanted to item place of argv
			try
				with timeout of 10 seconds
					set m to «class mssg» id (wanted as integer) of box
					if (message size of m) ≤ most then
						set end of out to wanted & mark & "f" & "source" & mark & "f" & (source of m)
					else
						set files to ""
						try
							repeat with f in (every mail attachment of m)
								set files to files & mark & "f" & (name of f)
							end repeat
						end try
						set end of out to wanted & mark & "f" & "heavy" & mark & "f" & (all headers of m) & mark & "f" & files
					end if
				end timeout
			on error number problem
				if problem is -1743 or problem is -600 or problem is -609 then error number problem
				set end of out to wanted & mark & "f" & "missed"
			end try
		end repeat
	end tell
	set AppleScript's text item delimiters to mark & "r"
	return out as text
end run

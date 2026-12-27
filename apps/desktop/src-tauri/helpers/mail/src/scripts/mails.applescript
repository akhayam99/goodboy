on stopIfLost(problem)
	if problem is in {-1712, -1743, -1744, -600, -609} then error number problem
end stopIfLost

on run argv
	set mark to item 1 of argv
	set most to (item 4 of argv) as integer
	set out to {}
	set startedAt to current date
	with timeout of 10 seconds
		tell application id "com.apple.mail"
			set box to mailbox (item 3 of argv) of (account id (item 2 of argv))
			repeat with place from 6 to count of argv
				set askedAt to current date
				if askedAt - startedAt > 2 then exit repeat
				set wanted to item place of argv
				try
					set m to «class mssg» id (wanted as integer) of box
					if (message size of m) ≤ most then
						set end of out to wanted & mark & "f" & "source" & mark & "f" & (source of m)
					else
						set files to ""
						try
							set fileNames to name of every mail attachment of m
							repeat with fileName in fileNames
								set files to files & mark & "f" & fileName
							end repeat
						on error number problem
							my stopIfLost(problem)
						end try
						set end of out to wanted & mark & "f" & "heavy" & mark & "f" & (all headers of m) & mark & "f" & files
					end if
				on error number problem
					if problem is -1712 then
						set end of out to wanted & mark & "f" & "late"
						exit repeat
					end if
					my stopIfLost(problem)
					set end of out to wanted & mark & "f" & "missed"
				end try
				if (current date) - askedAt ≥ 2 then
					set end of out to "slow"
					exit repeat
				end if
			end repeat
		end tell
	end timeout
	set AppleScript's text item delimiters to mark & "r"
	return out as text
end run

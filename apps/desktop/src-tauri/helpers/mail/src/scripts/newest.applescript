on run argv
	set mark to item 1 of argv
	set most to (item 4 of argv) as integer
	set out to {}
	set allIds to {}
	set allDates to {}
	set allSizes to {}
	set isSteady to false
	with timeout of 25 seconds
		tell application id "com.apple.mail"
			set box to mailbox (item 3 of argv) of (account id (item 2 of argv))
			set total to count of messages of box
			repeat 3 times
				if total is 0 then exit repeat
				set firstPlace to 1
				set lastPlace to total
				if total > most then
					set lastPlace to most
					try
						if (date received of message total of box) > (date received of message 1 of box) then
							set firstPlace to total - most + 1
							set lastPlace to total
						end if
					end try
				end if
				try
					set allIds to id of messages firstPlace thru lastPlace of box
					set allDates to date received of messages firstPlace thru lastPlace of box
					set allSizes to message size of messages firstPlace thru lastPlace of box
					set idsAfter to id of messages firstPlace thru lastPlace of box
					set isSteady to idsAfter is allIds and (count of allIds) is (count of allDates) and (count of allIds) is (count of allSizes)
				on error number problem
					if problem is not -1719 and problem is not -1728 then error number problem
				end try
				if isSteady then exit repeat
				set total to count of messages of box
			end repeat
			set end of out to total as text
			set startedAt to current date
			repeat with place from 1 to count of allIds
				if not isSteady and (current date) - startedAt > 8 then exit repeat
				try
					if isSteady then
						set received to item place of allDates
						set weight to item place of allSizes
					else
						set m to «class mssg» id (item place of allIds) of box
						set received to date received of m
						set weight to message size of m
					end if
					set moment to (received as «class isot») as string
					set end of out to ((item place of allIds) as text) & mark & "f" & moment & mark & "f" & (weight as text)
				end try
			end repeat
		end tell
	end timeout
	set AppleScript's text item delimiters to mark & "r"
	return out as text
end run

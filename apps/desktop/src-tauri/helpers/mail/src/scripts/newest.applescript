on run argv
	set mark to item 1 of argv
	set most to (item 4 of argv) as integer
	set out to {}
	with timeout of 25 seconds
		tell application id "com.apple.mail"
			set box to mailbox (item 3 of argv) of (account id (item 2 of argv))
			set total to count of messages of box
			set end of out to total as text
			if total > 0 then
				set firstPlace to 1
				set lastPlace to total
				if total > most then
					set lastPlace to most
					if (date received of message total of box) > (date received of message 1 of box) then
						set firstPlace to total - most + 1
						set lastPlace to total
					end if
				end if
				set allIds to id of messages firstPlace thru lastPlace of box
				set allDates to date received of messages firstPlace thru lastPlace of box
				set allSizes to message size of messages firstPlace thru lastPlace of box
				if (count of allIds) is (count of allDates) and (count of allIds) is (count of allSizes) then
					repeat with place from 1 to count of allIds
						try
							set moment to ((item place of allDates) as «class isot») as string
							set end of out to ((item place of allIds) as text) & mark & "f" & moment & mark & "f" & ((item place of allSizes) as text)
						end try
					end repeat
				end if
			end if
		end tell
	end timeout
	set AppleScript's text item delimiters to mark & "r"
	return out as text
end run

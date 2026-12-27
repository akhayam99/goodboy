on isOnePerson(theText)
	set AppleScript's text item delimiters to "<"
	set opens to (count of text items of theText) - 1
	set AppleScript's text item delimiters to "@"
	set signs to (count of text items of theText) - 1
	set AppleScript's text item delimiters to ""
	return opens is 1 or (opens is 0 and signs is 1)
end isOnePerson

on run argv
	set wanted to (item 4 of argv) as integer
	set toAddress to item 5 of argv
	set fromAddress to item 6 of argv
	set theSubject to item 7 of argv
	set theText to item 8 of argv
	set answeredId to item 9 of argv
	set most to 500
	with timeout of 25 seconds
		tell application id "com.apple.mail"
			if answeredId is "" then
				set answer to make new outgoing message with properties {visible:false}
				tell answer to make new to recipient at end of to recipients with properties {address:toAddress}
			else
				set box to mailbox (item 3 of argv) of (account id (item 2 of argv))
				set isSearched to wanted is 0
				if isSearched then
					set total to count of messages of box
					set firstPlace to 1
					set lastPlace to total
					if total > most then
						set lastPlace to most
						if (date received of message total of box) > (date received of message 1 of box) then
							set firstPlace to total - most + 1
							set lastPlace to total
						end if
					end if
					if total > 0 then
						set allNames to message id of messages firstPlace thru lastPlace of box
						repeat with place from 1 to count of allNames
							if (item place of allNames) is answeredId then
								set wanted to id of message (firstPlace + place - 1) of box
								exit repeat
							end if
						end repeat
					end if
				end if
				if wanted is 0 then return "gone"
				set m to «class mssg» id wanted of box
				if isSearched and (message id of m) is not answeredId then return "gone"
				if not my isOnePerson(reply to of m) then return "other"
				set answer to reply m opening window no reply to all no
				if (count of to recipients of answer) is not 1 or (address of to recipient 1 of answer) is not toAddress then
					try
						close answer saving no
					end try
					return "other"
				end if
			end if
			set sender of answer to fromAddress
			set subject of answer to theSubject
			set content of answer to theText
			save answer
		end tell
	end timeout
	return "saved"
end run

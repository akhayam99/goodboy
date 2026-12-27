property allNames : {}

on placeOf(answeredId)
	repeat with place from 1 to count of my allNames
		if (item place of my allNames) is answeredId then return place
	end repeat
	return 0
end placeOf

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
	with timeout of 25 seconds
		tell application id "com.apple.mail"
			if answeredId is "" then
				set answer to make new outgoing message with properties {visible:false}
				tell answer to make new to recipient at end of to recipients with properties {address:toAddress}
			else
				set box to mailbox (item 3 of argv) of (account id (item 2 of argv))
				set isSearched to wanted is 0
				if isSearched then
					set allNames to message id of every message of box
					set place to my placeOf(answeredId)
					if place > 0 then set wanted to id of message place of box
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

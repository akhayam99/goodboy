on run argv
	set wanted to (item 4 of argv) as integer
	set toAddress to item 5 of argv
	set fromAddress to item 6 of argv
	set theSubject to item 7 of argv
	set theText to item 8 of argv
	with timeout of 25 seconds
		tell application "Mail"
			set answer to missing value
			if wanted > 0 then
				try
					set m to «class mssg» id wanted of mailbox (item 3 of argv) of (account id (item 2 of argv))
					set found to reply m opening window no reply to all no
					if (count of to recipients of found) is 1 and (address of to recipient 1 of found) is toAddress then set answer to found
				end try
			end if
			if answer is missing value then
				set answer to make new outgoing message with properties {visible:false}
				tell answer to make new to recipient at end of to recipients with properties {address:toAddress}
			end if
			set sender of answer to fromAddress
			set subject of answer to theSubject
			set content of answer to theText
			save answer
		end tell
	end timeout
	return "saved"
end run

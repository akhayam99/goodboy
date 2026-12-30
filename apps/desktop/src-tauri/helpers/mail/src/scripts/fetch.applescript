on run argv
	with timeout of 5 seconds
		tell application id "com.apple.mail"
			check for new mail for (account id (item 1 of argv))
		end tell
	end timeout
	return "asked"
end run

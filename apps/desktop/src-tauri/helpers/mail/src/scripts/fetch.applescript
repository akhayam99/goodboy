on run argv
	if application id "com.apple.mail" is not running then error number -600
	with timeout of 5 seconds
		tell application id "com.apple.mail"
			set wanted to account id (item 1 of argv)
			ignoring application responses
				check for new mail for wanted
			end ignoring
		end tell
	end timeout
	return "asked"
end run

on run argv
	set mark to item 1 of argv
	with timeout of 25 seconds
		tell application id "com.apple.mail"
			set found to name of every mailbox of (account id (item 2 of argv))
		end tell
	end timeout
	set AppleScript's text item delimiters to mark & "r"
	return found as text
end run

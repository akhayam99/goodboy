on run argv
	with timeout of 5 seconds
		tell application id "com.apple.mail"
			return (count of accounts) as text
		end tell
	end timeout
end run

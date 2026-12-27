on stopIfLost(problem)
	if problem is in {-1712, -1743, -1744, -600, -609} then error number problem
end stopIfLost

on run argv
	set mark to item 1 of argv
	set out to {}
	with timeout of 100 seconds
		tell application id "com.apple.mail"
			repeat with a in every account
				try
					if enabled of a then
						set hostName to ""
						try
							set hostName to (server name of a) as text
						on error number problem
							my stopIfLost(problem)
						end try
						set mainAddress to ""
						try
							set mainAddress to (item 1 of (email addresses of a as list)) as text
						on error number problem
							my stopIfLost(problem)
						end try
						if mainAddress is "" or mainAddress is "missing value" then
							try
								set mainAddress to (user name of a) as text
							on error number problem
								my stopIfLost(problem)
							end try
						end if
						set end of out to ((id of a) as text) & mark & "f" & mainAddress & mark & "f" & hostName
					end if
				on error number problem
					my stopIfLost(problem)
				end try
			end repeat
		end tell
	end timeout
	set AppleScript's text item delimiters to mark & "r"
	return out as text
end run

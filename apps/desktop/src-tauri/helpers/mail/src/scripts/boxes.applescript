on stopIfLost(problem)
	if problem is in {-1712, -1743, -1744, -600, -609} then error number problem
end stopIfLost

on run argv
	set mark to item 1 of argv
	set accountId to item 2 of argv
	set out to {}
	set startedAt to current date
	with timeout of 10 seconds
		tell application id "com.apple.mail"
			set allBoxes to every mailbox of (account id accountId)
			set allNames to name of every mailbox of (account id accountId)
			set allHolders to {}
			try
				set allHolders to name of container of every mailbox of (account id accountId)
			on error number problem
				my stopIfLost(problem)
			end try
			set hasNames to (count of allNames) is (count of allBoxes)
			set hasHolders to (class of allHolders is list) and (count of allHolders) is (count of allBoxes)
			set inboxes to {}
			try
				set inboxes to every mailbox of inbox
			on error number problem
				my stopIfLost(problem)
			end try
			set sentBoxes to {}
			try
				set sentBoxes to every mailbox of sent mailbox
			on error number problem
				my stopIfLost(problem)
			end try
			repeat with turn from 1 to 3
				set role to item turn of {"inbox", "sent", "box"}
				set found to item turn of {inboxes, sentBoxes, allBoxes}
				repeat with place from 1 to count of found
					if (current date) - startedAt > 15 then
						set end of out to "cut"
						exit repeat
					end if
					try
						set b to item place of found
						if role is "box" or ((id of account of b) as text) is accountId then
							if role is "box" and hasNames then
								set leaf to item place of allNames
							else
								set leaf to name of b
							end if
							set parts to {leaf as text}
							set holder to a reference to container of b
							set holderName to missing value
							if role is "box" and hasHolders then
								set holderName to item place of allHolders
							else
								try
									set holderName to name of container of b
								on error number problem
									if problem is not -1728 then error number problem
								end try
							end if
							repeat while holderName is not missing value and (count of parts) < 30
								set beginning of parts to holderName as text
								set holder to a reference to container of holder
								set holderName to missing value
								try
									set holderName to name of holder
								on error number problem
									if problem is not -1728 then error number problem
								end try
							end repeat
							set AppleScript's text item delimiters to mark & "f"
							set end of out to role & mark & "f" & (parts as text)
						end if
					on error number problem
						my stopIfLost(problem)
						if role is "box" then set end of out to "cut"
					end try
				end repeat
			end repeat
		end tell
	end timeout
	set AppleScript's text item delimiters to mark & "r"
	return out as text
end run

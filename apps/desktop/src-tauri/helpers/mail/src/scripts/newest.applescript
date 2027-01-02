property allIds : {}
property allDates : {}
property allSizes : {}

on stopIfLost(problem)
	if problem is in {-1712, -1743, -1744, -600, -609} then error number problem
end stopIfLost

on newestOf(places, most)
	set kept to {}
	repeat while (count of places) > most
		set pivot to item (item ((count of places) div 2 + 1) of places) of my allDates
		set newer to {}
		set same to {}
		set older to {}
		repeat with turn from 1 to count of places
			set place to item turn of places
			set received to item place of my allDates
			if received > pivot then
				set end of newer to place
			else if received < pivot then
				set end of older to place
			else
				set end of same to place
			end if
		end repeat
		set missed to most - (count of newer)
		if missed ≤ 0 then
			set places to newer
		else if missed ≤ (count of same) then
			return kept & newer & (items 1 thru missed of same)
		else
			set kept to kept & newer & same
			set most to missed - (count of same)
			set places to older
		end if
	end repeat
	return kept & places
end newestOf

on isNewestLast()
	if (count of my allDates) is 0 then return false
	set lastDate to last item of my allDates
	set firstDate to first item of my allDates
	if lastDate is missing value or firstDate is missing value then return false
	return lastDate > firstDate
end isNewestLast

on newestPlaces(most)
	set total to count of my allDates
	set place to 1
	set pace to 1
	if my isNewestLast() then
		set place to total
		set pace to -1
	end if
	set oldest to missing value
	set places to {}
	repeat total times
		set received to item place of my allDates
		if received is not missing value and (oldest is missing value or received > oldest) then
			set end of places to place
			if (count of places) ≥ 2 * most then
				set places to my newestOf(places, most)
				set oldest to item (item 1 of places) of my allDates
				repeat with turn from 2 to most
					set received to item (item turn of places) of my allDates
					if received < oldest then set oldest to received
				end repeat
			end if
		end if
		set place to place + pace
	end repeat
	return my newestOf(places, most)
end newestPlaces

on run argv
	set mark to item 1 of argv
	set most to (item 4 of argv) as integer
	set out to {}
	set isSteady to false
	set startedAt to current date
	with timeout of 25 seconds
		tell application id "com.apple.mail"
			set box to mailbox (item 3 of argv) of (account id (item 2 of argv))
			set allIds to id of every message of box
			set total to count of allIds
			if total is 0 then return "0"
			if most is 0 then
				return (total as text) & mark & "f" & ((first item of my allIds) as text) & mark & "f" & ((last item of my allIds) as text)
			end if
			repeat 3 times
				try
					set allIds to id of every message of box
					set allDates to date received of every message of box
					set allSizes to message size of every message of box
					set idsAfter to id of every message of box
					set isSteady to idsAfter is allIds and (count of allIds) is (count of allDates) and (count of allIds) is (count of allSizes)
				on error number problem
					if problem is not -1719 and problem is not -1728 then error number problem
				end try
				if isSteady or (current date) - startedAt > 8 then exit repeat
			end repeat
			if isSteady then
				set total to count of allIds
				set places to my newestPlaces(most)
			else
				set total to count of allIds
				set places to {}
				set place to 1
				set pace to 1
				if my isNewestLast() then
					set place to count of allIds
					set pace to -1
				end if
				repeat while (count of places) < most and place > 0 and place ≤ (count of allIds)
					set end of places to place
					set place to place + pace
				end repeat
			end if
			set end of out to total as text
			set startedAt to current date
			repeat with turn from 1 to count of places
				if not isSteady and (current date) - startedAt > 8 then exit repeat
				try
					set place to item turn of places
					if isSteady then
						set received to item place of my allDates
						set weight to item place of my allSizes
					else
						set m to «class mssg» id (item place of my allIds) of box
						set received to date received of m
						set weight to message size of m
					end if
					set moment to (received as «class isot») as string
					set end of out to ((item place of my allIds) as text) & mark & "f" & moment & mark & "f" & (weight as text)
				on error number problem
					my stopIfLost(problem)
				end try
			end repeat
		end tell
	end timeout
	set AppleScript's text item delimiters to mark & "r"
	return out as text
end run

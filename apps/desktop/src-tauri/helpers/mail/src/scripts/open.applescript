on run argv
	set mark to item 1 of argv
	set most to (item 4 of argv) as integer
	set textMost to (item 5 of argv) as integer
	set wanted to item 6 of argv
	with timeout of 35 seconds
		tell application id "com.apple.mail"
			set box to mailbox (item 3 of argv) of (account id (item 2 of argv))
			set m to «class mssg» id (wanted as integer) of box
			if (message size of m) ≤ most then return wanted & mark & "f" & "source" & mark & "f" & (source of m)
			set body to (content of m) as text
			if (length of body) > textMost then set body to text 1 thru textMost of body
			return wanted & mark & "f" & "parts" & mark & "f" & (all headers of m) & mark & "f" & body
		end tell
	end timeout
end run

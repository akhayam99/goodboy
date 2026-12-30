
property standIds : {}
property standDates : {}
property standSizes : {}
property arrivals : 0

on fillStandIn(total, shape, coming)
	set my arrivals to coming
	set newest to current date
	set day of newest to 1
	set year of newest to 2026
	set month of newest to December
	set day of newest to 26
	set time of newest to 12 * hours
	repeat with place from 1 to total
		set age to place
		if shape is "back" then set age to total - place + 1
		if shape is "mixed" then set age to (((place * 7919) mod total) as integer) + 1
		if shape is "stray" and place is (total div 2) then set age to 0
		set end of my standIds to age
		set end of my standDates to newest - age * minutes
		set end of my standSizes to 1000 + age
	end repeat
	if shape is "undated" then set item 1 of my standDates to missing value
end fillStandIn

on askedOfAll(what)
	if what is "date" then return items of my standDates
	if what is "size" then return items of my standSizes
	set found to items of my standIds
	if my arrivals > 0 then
		set my arrivals to (my arrivals) - 1
		set beginning of my standIds to 900000 + (my arrivals)
		set beginning of my standDates to (item 1 of my standDates) + 1
		set beginning of my standSizes to 1
	end if
	return found
end askedOfAll

on askedOfOne(what, wanted)
	repeat with place from 1 to count of my standIds
		if (item place of my standIds) is wanted then
			if what is "date" then return item place of my standDates
			return item place of my standSizes
		end if
	end repeat
	error number -1728
end askedOfOne

on askedByPlace(what, place)
	if what is "date" then return item place of my standDates
	error number -1712
end askedByPlace

on askedOfMail(what, wanted)
	if what is "source" and wanted is 7 then delay 2.1
	if what is "source" and wanted is 9 then error number -1712
	if what is "source" and wanted is 8 then error number -10000
	if what is "source" and wanted is in {11, 12, 13, 14, 15, 16} then delay 1
	return what & " " & wanted
end askedOfMail

on accountNamed(wanted)
	if wanted is "GONE" then error number -1728
	if wanted is "CLOSED" then error "a closed Mail was asked"
	return wanted
end accountNamed

on askedToFetch(wanted)
	if wanted is not "AAAA-1" then error number -1728
end askedToFetch

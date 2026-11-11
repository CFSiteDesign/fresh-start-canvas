-- Nottingham Trent's university record was saved as "university of nottingham trent" (short name "Trent"). Its first
-- ambassador, Stacey, signed on 11 Nov 2026 and calls it NTU, so it shows as Nottingham Trent University / NTU on her
-- portal, giveaway and trip pages.
update universities
set name = 'Nottingham Trent University',
    short_name = 'NTU'
where id = 'b25564ec-c41d-41f9-8165-8942cabaec6f';

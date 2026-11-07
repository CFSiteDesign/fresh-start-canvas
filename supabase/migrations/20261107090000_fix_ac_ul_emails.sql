-- Giveaway sign-ups who typed .ac.ul (or .co.ul) for .uk: their emails bounced, so the trip info pack would too.
-- Two Liverpool students (hsjrob31 and hlrconle, 5 and 6 Nov 2026). Corrected at Ewan's request, 7 Nov 2026; the
-- sign-up now catches this slip (contact.ts, emailSlip).
update entrants
set email = regexp_replace(email, '\.(ac|co)\.ul$', '.\1.uk', 'i'),
    email_normalised = regexp_replace(email_normalised, '\.(ac|co)\.ul$', '.\1.uk', 'i')
where email ~* '\.(ac|co)\.ul$';

-- Three Liverpool sign-ups' trip info packs bounced on 7 and 8 Nov 2026 because of a slip in their email: two typed
-- liverpool.ac.ul (corrected by 20261107090000_fix_ac_ul_emails.sql) and one typed ljmu.ac (corrected here). With the
-- right address, each gets the pack again on the next hourly run of trip-pack-email (Ewan, 9 Nov 2026).
update entrants
set email = email || '.uk',
    email_normalised = email_normalised || '.uk'
where email ~* '@ljmu\.ac$';

update entrants
set pack_emailed_at = null
where lower(email) in ('hsjrob31@liverpool.ac.uk', 'hlrconle@liverpool.ac.uk', 'hsslste1@ljmu.ac.uk');

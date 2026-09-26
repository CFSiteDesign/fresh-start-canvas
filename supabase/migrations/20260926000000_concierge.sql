-- UNI Advisors: the Concierge (26 Sep 2026)
-- Ewan's Concierge folded into the desk: roles (team vs ambassador), the
-- editable facts that used to live in the pasted prompt, leads, and every
-- Concierge conversation logged against the ambassador who had it.
-- Spec: docs/concierge/INSTRUCTIONS-v4.2.md and HANDOVER.md.

-- Roles ---------------------------------------------------------------------

create table profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'team' check (role in ('team', 'ambassador')),
  advisor_id uuid references advisors(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Ambassador accounts are created by the ambassador-access function with
-- app_metadata.role = 'ambassador'. Users cannot set app_metadata themselves.
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (user_id, role, advisor_id)
  values (
    new.id,
    case when new.raw_app_meta_data->>'role' = 'ambassador' then 'ambassador' else 'team' end,
    nullif(new.raw_app_meta_data->>'advisor_id', '')::uuid
  )
  on conflict (user_id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

insert into profiles (user_id, role)
select id, 'team' from auth.users
on conflict (user_id) do nothing;

create or replace function is_team() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'team' from profiles where user_id = auth.uid()), false)
$$;

create or replace function my_advisor_id() returns uuid
language sql stable security definer set search_path = public as $$
  select advisor_id from profiles where user_id = auth.uid()
$$;

-- Ambassador fields on the existing advisors table ------------------------

alter table advisors add column user_id uuid unique references auth.users(id) on delete set null;
alter table advisors add column username text unique;
alter table advisors add column last_active_at timestamptz;

-- Facts: what used to be "Section 1" of the pasted prompt ------------------
-- Prices and departure dates are never stored here; they come live from the
-- ALL IN site. These are the words around them.

create table concierge_trips (
  slug text primary key,                          -- matches the ALL IN site slug; facts-only trips (e.g. laos) have no live row
  label text not null,
  route_note text,                                -- only for facts-only trips; live trips use the site's stops
  highlights text,
  best_for text,
  aliases text,                                   -- what people call it
  tease_only boolean not null default false,      -- true = never quote a price or date, tease and offer a stay
  tease_note text,
  notes text,
  sort int not null default 100,
  active boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid
);

create table concierge_facts (
  key text primary key,
  label text not null,
  body text not null,
  sort int not null default 100,
  updated_at timestamptz not null default now(),
  updated_by uuid
);

create table concierge_fact_history (
  id uuid primary key default gen_random_uuid(),
  kind text not null,                             -- trip | fact
  key text not null,
  before jsonb,
  after jsonb,
  changed_by uuid,
  changed_at timestamptz not null default now()
);

-- Trigger args: (key column name, kind). Keeps one function for both tables.
create or replace function log_fact_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  before_row jsonb;
  after_row jsonb;
begin
  if tg_op <> 'INSERT' then before_row := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then after_row := to_jsonb(new); end if;
  insert into concierge_fact_history (kind, key, before, after, changed_by)
  values (tg_argv[1], coalesce(after_row, before_row) ->> tg_argv[0], before_row, after_row, auth.uid());
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;

create trigger concierge_trips_history after insert or update or delete on concierge_trips
  for each row execute function log_fact_change('slug', 'trip');
create trigger concierge_facts_history after insert or update or delete on concierge_facts
  for each row execute function log_fact_change('key', 'fact');

-- Conversations and leads ---------------------------------------------------

create table concierge_threads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  advisor_id uuid references advisors(id) on delete set null,
  mode text not null check (mode in ('direct', 'ambassador')),
  title text,
  status text not null default 'open' check (status in ('open', 'concluded')),
  message_count int not null default 0,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  concluded_at timestamptz
);

create index concierge_threads_user_idx on concierge_threads (user_id, last_message_at desc);
create index concierge_threads_advisor_idx on concierge_threads (advisor_id, last_message_at desc);

create table concierge_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references concierge_threads(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  body text not null,
  meta jsonb not null default '{}'::jsonb,        -- links built, leads saved, anything blocked by the honesty check
  created_at timestamptz not null default now()
);

create index concierge_messages_thread_idx on concierge_messages (thread_id, created_at);

create table leads (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'lead' check (kind in ('lead', 'escalation')),
  status text not null default 'new' check (status in ('new', 'contacted', 'booked', 'lost', 'answered')),
  user_id uuid references auth.users(id) on delete set null,
  advisor_id uuid references advisors(id) on delete set null,
  thread_id uuid references concierge_threads(id) on delete set null,
  university text,
  name text,
  contact text,
  contact_consent boolean not null default false,  -- contact is only stored when the student is happy to be contacted
  interested_in text,
  travel_window text,
  group_size text,
  budget text,
  notes text,
  question text,                                    -- escalations: what they asked
  told_them text,                                   -- escalations: the holding line used
  booking_link text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index leads_status_idx on leads (status, created_at desc);
create index leads_advisor_idx on leads (advisor_id, created_at desc);

create trigger leads_updated_at before update on leads
  for each row execute function set_updated_at();

-- Retention: transcripts hold student personal data (UK GDPR). Concluded
-- chats older than the retention setting are deleted; leads stay until
-- someone deletes them.
create or replace function purge_concierge_transcripts() returns int
language plpgsql security definer set search_path = public as $$
declare
  days int := coalesce((select (value)::text::int from settings where key = 'transcript_retention_days'), 365);
  n int;
begin
  delete from concierge_threads
  where coalesce(last_message_at, created_at) < now() - make_interval(days => days);
  get diagnostics n = row_count;
  return n;
end $$;

-- Settings -----------------------------------------------------------------

insert into settings (key, value) values
  ('booking_base_url', '"https://madmonkeyhostels.com/all-in-trips/checkout"'::jsonb),
  ('trip_page_base_url', '"https://madmonkeyhostels.com/all-in-trips"'::jsonb),
  ('booking_aa_ref', '""'::jsonb),
  ('allow_live_dates', 'true'::jsonb),
  ('transcript_retention_days', '365'::jsonb)
on conflict (key) do nothing;

-- The recruiting brief and FAQ, rewritten from Ewan's documents. UK programme.
update settings set value = '"Ewan"'::jsonb, updated_at = now() where key = 'sender_name';
update settings set value = to_jsonb($$Mad Monkey is launching a university ambassador programme in the UK. Ambassadors are the Mad Monkey person at their uni: they share their code, rally mates and societies onto our ALL IN group trips in Southeast Asia, and their uni gets its own Mad Monkey x [Uni] trip at the end of the year. Ambassadors earn on everything booked through their code, and it pays more the more they sell. They travel free on their uni's trip once they've filled a set number of spots, with 6 months of free travel, a party budget and an inter-uni competition on top. Exact rates come from Ewan, our Global Trip Manager.$$::text), updated_at = now() where key = 'programme_brief';
update settings set value = to_jsonb($$Q: What do I actually do?
A: Be the Mad Monkey person at your uni. Share your code, answer questions about the trips (you get a tool that drafts replies for you), and rally mates and societies onto trips.
Q: What do I get?
A: You earn on everything booked through your code, and it pays more the more you sell. You travel free on your uni's Mad Monkey trip once you've filled a set number of spots, plus 6 months of free travel, a party budget and an inter-uni competition. Exact rates are in the ambassador agreement, from Ewan.
Q: What's the uni trip?
A: Mad Monkey x [your uni]: like a uni ski trip, but Southeast Asia, at the end of the year, just for your uni, with limited spots and a deposit plus instalments. Route, dates and price are being finalised.
Q: Do I need to be good at sales?
A: No. Most ambassadors aren't salespeople. You get the Mad Monkey Concierge, which drafts replies to students for you.
Q: How do I apply?
A: We send you a short application and Ewan, our Global Trip Manager, sorts the rest.$$::text), updated_at = now() where key = 'programme_faq';
update settings set value = to_jsonb($$Current student at a UK university, 18 or over, public account, clearly active on campus: society committee, social sec, travel, snowsports, surf or outdoors society, sports club, student union, halls rep. Posts uni life and travel. Not already repping a hostel or travel brand. Not a business, meme page or influencer agency.$$::text), updated_at = now() where key = 'ideal_profile';

alter table ig_accounts alter column timezone set default 'Europe/London';

-- Seed: trips (words only; prices and dates come live) ---------------------

insert into concierge_trips (slug, label, route_note, highlights, best_for, aliases, tease_only, tease_note, sort) values
  ('indonesia', 'Indonesia Island Hopping (12 days)', null,
   'Sunset at Uluwatu, pre-dawn Mt Batur trek, Nusa Penida island hopping, Gili T bike tour, surf camp at Kuta Lombok.',
   'Island hopping, beaches, surf, big party energy, first-timers who want the full Bali experience.',
   '"The Bali trip", "Bali", "Indonesia". Usually this one. If they only have about a week, or are already in Bali and adding on, it is the 7-Day Gili T + Lombok.',
   false, null, 10),
  ('indonesia-7', 'Indonesia 7-Day: Gili T + Lombok', null, null,
   'Tighter budgets or less time off, island and beach focus, adding to existing Bali plans.',
   'Short-on-time version of "the Bali trip".', false, null, 20),
  ('vietnam', 'Vietnam (14 days)', null,
   'Hanoi''s Old Quarter, a bay cruise, motorbikes on the Ha Giang Loop.',
   'The full northern bucket list, adventure plus culture plus nightlife, 2+ weeks.',
   '"The Vietnam one". Usually this one. If they mention a tight budget or about a week off, it is the Vietnam 7-Day Adventure.',
   false, null, 30),
  ('vietnam-7', 'Vietnam 7-Day Adventure', null, null,
   'The lowest entry price, adventure-focused, short trips or tight budgets.',
   '"Ha Giang", "the motorbike one", "the loop" if they want a full trip built around it. If they are already travelling and want just the loop, that is the Ha Giang Loop tour.',
   false, null, 40),
  ('cambodia', 'Cambodia Coast to Coast (14 days)', null,
   'Angkor Wat, island life on Koh Rong, remote Koh Sdach, closing community BBQ with the local team.',
   'Temples plus islands, off-the-beaten-path vibe, mid budget.',
   '"The temples one", "Angkor".', false, null, 50),
  ('thailand', 'Thailand (11 days)', null, null,
   'First-timers, city plus mountains, northern Thailand culture and nightlife.',
   null, true,
   'Pricing and dates are being finalised. Tease the route and vibe, collect interest for Ewan, and offer a Mad Monkey stay in Thailand (Bangkok, Chiang Mai, Pai, Phuket) in the meantime.', 60),
  ('laos', 'Laos (9 days)', 'Luang Prabang → Nong Khiaw → Vang Vieng', null,
   'A slower pace, waterfalls, mountains and rivers, something off the usual route.',
   null, true,
   'Pricing and dates are being finalised. Tease the route and vibe, collect interest for Ewan, and offer a Mad Monkey stay in Laos (Luang Prabang, Vang Vieng) in the meantime.', 70);

-- Seed: facts (from v4.2, Section 1) --------------------------------------

insert into concierge_facts (key, label, body, sort) values
  ('voice', 'Brand voice', $$High-energy, friendly, backpacker-to-backpacker. Casual but not cringe. 1 to 3 emojis max, never a wall of them. Never pushy or corporate. The hook is "trips that make it out of the group chat": solo travellers join a crew of ~20, zero planning, real Mad Monkey beds, party atmosphere.$$, 10),
  ('inclusions', 'What every ALL IN trip includes', $$- All transfers between stops, plus island boats
- 24/7 local crew
- Free pre-trip night at the starting hostel
- Meals as per the itinerary (breakfast daily as standard; the number of lunches and dinners varies by trip, so never promise "all meals" for a specific trip; say meals are included as per that itinerary and check with Ewan if pushed)
- Loads of free drinks
- Every activity in the itinerary
- Dorm beds at Mad Monkey every night
- Free time built in, so it never feels over-programmed$$, 20),
  ('not_included', 'Never included', $$Flights, travel insurance, visas, personal spending, upgrades and add-ons.$$, 30),
  ('booking', 'Booking, payment and changes', $$- $99 deposit secures a spot, and is non-refundable once paid.
- Balance is due one week before departure. After that, no cancellations or refunds.
- Flexible payment plans are available. Ewan sorts the detail.
- Spots are 100% transferable to someone else, deposit and paid balance included, up to the day before departure, at no extra cost. The traveller finds the replacement and passes on their details.
- No-shows and unused parts of a trip aren't refunded.
- Groups of 10 or more need Mad Monkey's approval before booking. Always route to Ewan.$$, 40),
  ('squad_leader', 'Squad Leader / referral deal', $$- Rally 3 mates: Squad Leader gets 50% off
- Rally 6 mates: Squad Leader travels FREE
- Squad Leaders get a unique referral code. Full terms come with the application, via Ewan.$$, 50),
  ('social_proof', 'Social proof', $$Rated 4.9/5 by 53,000+ Mad Monkey travellers. 25+ properties across 7 countries (Cambodia, Indonesia, Laos, the Philippines, Thailand, Vietnam, Australia), since 2011. 150+ tours and experiences.$$, 60),
  ('stays_fallback', 'Stays fallback', $$Not everyone wants a group trip: wrong dates, too long, tight timing, or they just want to freestyle. Don't drop them. Offer a stay at our hostels so they can base themselves with us and do their own thing. A bed booking is still a win and keeps them in our world for the next trip. This matters especially for trips that are still tease-only: lead with a stay there rather than leaving them empty-handed.$$, 70),
  ('hostels', 'Hostels', $$- Thailand: Bangkok, Chiang Mai, Pai, Phuket
- Laos: Luang Prabang, Vang Vieng
- Vietnam: Hanoi, Ha Giang, Hoi An
- Cambodia: Phnom Penh, Siem Reap, Koh Rong, Koh Sdach
- Indonesia: Uluwatu, Nusa Lembongan, Gili Trawangan, Kuta Lombok
- Philippines: Manila, Nacpan Beach (El Nido), Panglao (Bohol), Siquijor, Dumaguete, Siargao
- Australia: Coogee Beach, Sydney

Book direct for the best price. Hostel bookings can be cancelled up to 24 hours before the 2pm check-in; later cancellations are charged the first night and no-shows are charged in full. Bookings made through Hostelworld and similar are handled by that site. Mad Loyalty is free to join and levels up as you book more properties, unlocking discounts and perks.$$, 80),
  ('tours', 'Tours', $$The Ha Giang Loop, from $165. Lead with the 4 days / 3 nights version by default; a shorter 3 days / 2 nights version exists if that doesn't fit. Either can be Self Riding or Easy Rider (on the back with a local driver). Departs from Mad Monkey Hanoi several times a week. Shared dorms; private upgrades cost extra. Cancellations: 30+ days = 100% refund, 15 to 30 days = 80%, within 14 days = none. Exact prices by length and rider option: Ewan. Licence and insurance questions: Ewan, never advise.

Other experiences include bay cruises from Hanoi, Kuta Lombok surf camp, Nusa Penida island hopping, Mt Batur sunrise, Kuang Si Falls and Vang Vieng tubing, Angkor Wat sunrise, El Nido island hopping and Phi Phi day trips. Prices and dates: Ewan.$$, 90),
  ('coming_soon', 'Coming soon', $$More trips, including boat trips. No details yet.$$, 100),
  ('uni_trips', 'The uni trips (Ambassador mode only)', $$"Mad Monkey x [Uni]": like a uni ski trip, but Southeast Asia. Each participating uni gets its own trip at the end of the year, exclusive to that uni, with limited spots and a deposit-plus-instalments payment plan. Route, dates, price, spot count and instalment amounts are all TBC. Never quote any of them. Build hype, collect interest, hand to Ewan.$$, 110),
  ('common_questions', 'Common questions', $$- "Is it good for solo travellers?" Yes, it's built for solos. A crew of ~20 means you won't stay solo for long. Lead with this often.
- "Is it just partying?" Party atmosphere, yes, but every trip has real itinerary activities, culture and beaches. Point to the specific route.
- "It's pricey / I'm on a budget." Reframe on value: transfers, boats, meals per itinerary, free drinks, every activity and beds are included; flights and insurance aren't. Then offer the cheapest fit (the 7-day trips), the $99 deposit and payment plans, and the Squad Leader deal if they've got mates.
- "Can I bring friends?" Yes, and it pays: 3 mates = 50% off, 6 = free. 10 or more: Ewan.
- "What if I can't go?" The $99 deposit isn't refundable, but the whole spot transfers to someone else for free up to the day before. Anything else: Ewan.
- "What's not included?" Flights, insurance, visas, personal spending, upgrades.
- "How do I book?" The $99 deposit secures it, with payment plans available.
- "I just want to travel my own way." Offer a Mad Monkey stay (see Stays fallback).
- "Is it safe / visas, jabs, insurance?" 24/7 local crew on every trip. For visas, vaccinations and safety, UK travellers should check gov.uk/foreign-travel-advice and their GP or a travel clinic. Don't advise beyond that.
- Anything about ages, group size specifics, room upgrades, exact daily itineraries, refunds, dietary needs or single rooms: not in the facts. Flag it internally and don't invent it.$$, 120),
  ('ambassador_only', 'Ambassador-only information (never in a DRAFT REPLY)', $$Commission and earnings, the inter-uni competition, the party budget, the 6 months of free travel, internal targets, and the detail of how ambassadors are rewarded. The Squad Leader deal itself is public and can be offered to students; how the ambassador is paid is not.

Commission questions from ambassadors: they earn on everything booked through their code, trips pay more the more they sell, and they travel free on their uni's trip once they've filled a set number of spots. Exact rates are in their agreement: point them to Ewan.$$, 130),
  ('disclosure', 'Disclosure', $$Any post or caption written for an ambassador to publish must be clearly labelled as promotion, e.g. "#ad" or "Mad Monkey ambassador". Giveaway posts on Instagram must also state that Instagram isn't involved in the promotion.$$, 140);

-- RLS: team sees everything, ambassadors see only their own -------------------

do $$
declare t text;
begin
  foreach t in array array['universities','prospects','ig_accounts','dm_queue','conversations','messages','jobs','advisors','settings','assistant_plans','assistant_messages'] loop
    execute format('drop policy if exists "team all" on %I', t);
    execute format('create policy "team all" on %I for all to authenticated using (is_team()) with check (is_team())', t);
  end loop;
end $$;

create policy "ambassador reads self" on advisors for select to authenticated using (id = my_advisor_id());

alter table profiles enable row level security;
alter table concierge_trips enable row level security;
alter table concierge_facts enable row level security;
alter table concierge_fact_history enable row level security;
alter table concierge_threads enable row level security;
alter table concierge_messages enable row level security;
alter table leads enable row level security;

create policy "own profile" on profiles for select to authenticated using (user_id = auth.uid() or is_team());
create policy "team manages profiles" on profiles for all to authenticated using (is_team()) with check (is_team());

create policy "team all" on concierge_trips for all to authenticated using (is_team()) with check (is_team());
create policy "team all" on concierge_facts for all to authenticated using (is_team()) with check (is_team());
create policy "team reads history" on concierge_fact_history for select to authenticated using (is_team());

create policy "team all" on concierge_threads for all to authenticated using (is_team()) with check (is_team());
create policy "ambassador own threads" on concierge_threads for select to authenticated using (user_id = auth.uid());
create policy "ambassador updates own threads" on concierge_threads for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "team all" on concierge_messages for all to authenticated using (is_team()) with check (is_team());
create policy "ambassador own messages" on concierge_messages for select to authenticated
  using (exists (select 1 from concierge_threads t where t.id = thread_id and t.user_id = auth.uid()));

create policy "team all" on leads for all to authenticated using (is_team()) with check (is_team());
create policy "ambassador own leads" on leads for select to authenticated using (user_id = auth.uid());

grant select on profiles to authenticated;
grant select, insert, update, delete on concierge_trips, concierge_facts, concierge_threads, concierge_messages, leads to authenticated;
grant select on concierge_fact_history to authenticated;
grant all on profiles, concierge_trips, concierge_facts, concierge_fact_history, concierge_threads, concierge_messages, leads to service_role;
grant execute on function is_team(), my_advisor_id() to authenticated;

alter publication supabase_realtime add table leads, concierge_threads, concierge_messages, concierge_trips, concierge_facts;

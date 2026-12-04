-- Het grote quote boek: voer dit script uit in Supabase SQL Editor.
create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  person text not null check (char_length(trim(person)) between 1 and 100),
  location text check (location is null or char_length(location) <= 150),
  description text check (description is null or char_length(description) <= 500),
  quote text not null check (char_length(trim(quote)) between 1 and 1000),
  created_at timestamptz not null default now()
);

alter table public.quotes enable row level security;

-- Iedereen met de websitelink mag quotes bekijken en toevoegen.
create policy "Iedereen mag quotes bekijken"
on public.quotes for select
to anon, authenticated
using (true);

create policy "Iedereen mag quotes toevoegen"
on public.quotes for insert
to anon, authenticated
with check (
  char_length(trim(person)) between 1 and 100
  and char_length(trim(quote)) between 1 and 1000
);

-- Alleen een account waarvan app_metadata.role = 'admin' mag verwijderen.
create policy "Alleen admin mag quotes verwijderen"
on public.quotes for delete
to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Geen publieke update-policy: quotes kunnen niet door bezoekers worden aangepast.

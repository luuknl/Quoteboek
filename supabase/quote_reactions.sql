-- Additive rollout. Does not modify quote rows or the existing login.
create schema quote_reaction_private;
revoke all on schema quote_reaction_private from public, anon, authenticated;
grant usage on schema quote_reaction_private to authenticated;

create table quote_reaction_private.votes (
  quote_id uuid not null references public.quotes(id) on delete cascade,
  browser_hash bytea not null check (octet_length(browser_hash) = 32),
  liked boolean not null default false,
  rating smallint check (rating between 1 and 5),
  primary key (quote_id, browser_hash)
);
alter table quote_reaction_private.votes enable row level security;
revoke all on quote_reaction_private.votes from public, anon, authenticated;

create function quote_reaction_private.reactions(
  p_browser uuid, p_quotes uuid[], p_liked boolean, p_rating smallint
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  browser_key bytea;
begin
  if auth.uid() is null or not (
    coalesce(auth.jwt()->>'email' = 'gast@hetgrotequoteboek.nl', false)
    or coalesce(auth.jwt()->'app_metadata'->>'role' = 'admin', false)
  ) then
    raise exception 'Sign-in required' using errcode = '42501';
  end if;
  if p_browser is null or coalesce(cardinality(p_quotes), 0) not between 1 and 200
     or (p_rating is not null and p_rating not between 0 and 5) then
    raise exception 'Invalid reaction' using errcode = '22023';
  end if;
  browser_key := pg_catalog.sha256(pg_catalog.uuid_send(p_browser));

  if p_liked is not null or p_rating is not null then
    if cardinality(p_quotes) <> 1 then
      raise exception 'Select one quote' using errcode = '22023';
    end if;
    insert into quote_reaction_private.votes as v (quote_id, browser_hash, liked, rating)
      values (p_quotes[1], browser_key, coalesce(p_liked,false), nullif(p_rating,0))
    on conflict (quote_id, browser_hash) do update set
      liked = coalesce(p_liked,v.liked),
      rating = case when p_rating is null then v.rating else nullif(p_rating,0) end;
  end if;

  return (
    select coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb)
    from (
      select q.id as quote_id,
        count(*) filter (where v.liked)::integer as likes,
        count(v.rating)::integer as ratings,
        round(avg(v.rating),1) as average,
        coalesce(bool_or(v.liked) filter (where v.browser_hash = browser_key), false) as liked,
        max(v.rating) filter (where v.browser_hash = browser_key) as rating
      from public.quotes q
      left join quote_reaction_private.votes v on v.quote_id = q.id
      where q.id = any(p_quotes)
      group by q.id
    ) s
  );
end;
$$;
revoke all on function quote_reaction_private.reactions(uuid,uuid[],boolean,smallint) from public, anon, authenticated;
grant execute on function quote_reaction_private.reactions(uuid,uuid[],boolean,smallint) to authenticated;

create function public.quote_reactions(
  p_browser uuid, p_quotes uuid[], p_liked boolean default null, p_rating smallint default null
) returns jsonb
language sql security invoker set search_path = ''
as $$
  select quote_reaction_private.reactions(p_browser,p_quotes,p_liked,p_rating);
$$;
revoke all on function public.quote_reactions(uuid,uuid[],boolean,smallint) from public, anon, authenticated;
grant execute on function public.quote_reactions(uuid,uuid[],boolean,smallint) to authenticated;

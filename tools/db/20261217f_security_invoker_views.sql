-- Security sweep Dec 17, 2026: M1 (security definer views) and M2 (security definer functions audit).
-- M1: bot_rating_stats, member_listings and bot_latest_versions must aggregate or join rows that anon and
-- signed-in users are deliberately NOT allowed to read directly (other people's ratings, other sellers'
-- submissions and logos, revision storage paths). Turning on security_invoker while keeping the same query
-- would break them or force opening those tables. Instead each view keeps its exact result through a
-- SECURITY DEFINER SQL function in the schema bh_internal, which the Data API does not expose, and the view
-- itself becomes security_invoker and only calls that function. owned_bots only reads the caller's own rows,
-- so it simply gets security_invoker = true.
-- M2: all 12 SECURITY DEFINER RPCs already pin search_path, check auth.uid()/admins internally, and are not
-- executable by PUBLIC or anon (track_view is intentionally callable by anon). Only bh_grant_included_month,
-- a server-only helper, still had the default PUBLIC EXECUTE; it is revoked below.

create schema if not exists bh_internal;
revoke all on schema bh_internal from public;
grant usage on schema bh_internal to anon, authenticated, service_role;

create or replace function bh_internal.bot_latest_versions()
returns table (slug text, name text, version integer, released_at timestamptz, sha256 text,
               release_notes text, category text, file_name text, changelog text)
language sql stable security definer set search_path = ''
as $fn$
  select b.slug, b.name, r.version, r.created_at, r.sha256, r.release_notes, b.category,
         regexp_replace(r.storage_path, '^.*/'::text, ''::text), r.changelog
    from public.bots b
    join lateral ( select v.version, v.created_at, v.sha256, v.release_notes, v.storage_path, v.changelog
                     from public.bot_revisions v
                    where v.bot_id = b.id and v.status = 'approved'::text
                    order by v.version desc
                    limit 1) r on true
   where b.status = 'approved'::text and b.is_test = false and b.members_only = false;
$fn$;

create or replace function bh_internal.bot_rating_stats()
returns table (bot_id uuid, slug text, n integer, avg_stars double precision)
language sql stable security definer set search_path = ''
as $fn$
  select b.id, b.slug, count(r.*)::integer, round(avg(r.stars), 3)::double precision
    from public.bots b
    join public.bot_ratings r on r.bot_id = b.id
   where b.status = 'approved'::text and (b.members_only = false or private.is_member(auth.uid()))
   group by b.id, b.slug;
$fn$;

create or replace function bh_internal.member_listings()
returns table (bot_id uuid, slug text, name text, description text, price_cents integer, seller_name text,
               trade text, art_files text[], card_path text, sub_id text, logo_path text, listed_at timestamptz,
               members_only boolean, x_handle text, x_blue boolean)
language sql stable security definer set search_path = ''
as $fn$
  select b.id, b.slug, b.name, b.description, b.price_cents, b.designer_name, s.trade, s.art_files, s.card_path,
         s.id::text, sl.approved_path, s.updated_at, b.members_only, xv.x_handle, coalesce(xv.is_blue_verified, false)
    from public.bots b
    join public.member_submissions s on s.bot_id = b.id and s.status = 'listed'::text
    left join public.seller_logos sl on sl.user_id = b.designer_id and sl.approved_path is not null
    left join public.x_verifications xv on xv.user_id = b.designer_id
   where b.category = 'marketplace'::text and b.status = 'approved'::text and b.is_test = false
     and private.is_seller(b.designer_id)
     and (b.members_only = false or private.is_member(auth.uid()));
$fn$;

revoke all on function bh_internal.bot_latest_versions() from public;
revoke all on function bh_internal.bot_rating_stats() from public;
revoke all on function bh_internal.member_listings() from public;
grant execute on function bh_internal.bot_latest_versions() to anon, authenticated, service_role;
grant execute on function bh_internal.bot_rating_stats() to anon, authenticated, service_role;
grant execute on function bh_internal.member_listings() to anon, authenticated, service_role;

create or replace view public.bot_latest_versions with (security_invoker = true) as
  select * from bh_internal.bot_latest_versions();
create or replace view public.bot_rating_stats with (security_invoker = true) as
  select * from bh_internal.bot_rating_stats();
create or replace view public.member_listings with (security_invoker = true) as
  select * from bh_internal.member_listings();
alter view public.owned_bots set (security_invoker = true);

-- keep the existing read-only grants (create or replace keeps them; repeated here for clarity)
grant select on public.bot_latest_versions, public.bot_rating_stats, public.member_listings to anon, authenticated;
grant select on public.owned_bots to authenticated;

-- M2 hardening: server-only helper should not be callable by clients
revoke execute on function public.bh_grant_included_month(uuid, timestamptz) from public, anon, authenticated;

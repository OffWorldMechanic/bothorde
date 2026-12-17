
-- BotHorde Dec 17: seller listing cap (10), one pending zip/logo, designer auto-approve, seller revision pricing,
-- privacy-friendly page-view counter, admin-only analytics + sales RPCs.

-- 1) seller revision pricing (per bot)
alter table public.bots add column if not exists revisions_free boolean not null default false;
alter table public.bots add column if not exists revision_price_cents integer;
alter table public.bots drop constraint if exists bots_revision_price_chk;
alter table public.bots add constraint bots_revision_price_chk check (revision_price_cents is null or (revision_price_cents between 50 and 20000));

-- 2) listing cap + one pending zip
create or replace function private.listed_count(p_uid uuid) returns integer
 language sql stable security definer set search_path to '' as $$
  select count(*)::int from public.bots b where b.designer_id = p_uid and b.status = 'approved' and b.is_test = false $$;
create or replace function private.has_pending_zip(p_uid uuid) returns boolean
 language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.member_submissions m where m.user_id = p_uid and m.status in ('submitted','scanning','pass','needs_review','approved')) $$;

create or replace function private.ms_before_insert() returns trigger
 language plpgsql security definer set search_path to '' as $$
begin
  if private.is_admin(new.user_id) then return new; end if;            -- Ken's account is exempt
  if private.has_pending_zip(new.user_id) then
    raise exception 'one_pending_zip' using errcode = 'check_violation', hint = 'Wait until BotHorde reviews your current upload.';
  end if;
  if private.listed_count(new.user_id) >= 10 then
    raise exception 'listing_limit' using errcode = 'check_violation', hint = 'Sellers can have at most 10 bots listed.';
  end if;
  return new;
end $$;
drop trigger if exists ms_guard_insert on public.member_submissions;
create trigger ms_guard_insert before insert on public.member_submissions for each row execute function private.ms_before_insert();

create or replace function private.bots_listing_cap() returns trigger
 language plpgsql security definer set search_path to '' as $$
begin
  if new.status = 'approved' and new.is_test = false and new.designer_id is not null
     and (tg_op = 'INSERT' or old.status is distinct from 'approved')
     and not private.is_admin(new.designer_id)
     and private.listed_count(new.designer_id) >= 10 then
    raise exception 'listing_limit' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists bots_listing_cap on public.bots;
create trigger bots_listing_cap before insert or update of status on public.bots for each row execute function private.bots_listing_cap();

-- 3) designer level auto-approved (logo and first zip still wait for Ken)
create or replace function private.profiles_auto_designer() returns trigger
 language plpgsql security definer set search_path to '' as $$
begin
  if new.designer_requested is true and coalesce(old.is_designer, false) = false then new.is_designer := true; end if;
  return new;
end $$;
drop trigger if exists profiles_auto_designer on public.profiles;
create trigger profiles_auto_designer before update on public.profiles for each row execute function private.profiles_auto_designer();
update public.profiles set is_designer = true where designer_requested is true and is_designer is not true;

-- 4) seller revision pricing RPC + data
CREATE OR REPLACE FUNCTION public.my_seller_listings()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid := auth.uid(); out jsonb;
begin
  if uid is null then raise exception 'sign_in_required' using errcode = '42501'; end if;
  with mine as (
    select b.* from public.bots b where b.designer_id = uid and b.is_test = false
  ), sales as (
    select p.bot_id, p.sold_version, false as bundle
      from public.purchases p join mine m on m.id = p.bot_id
     where p.status = 'paid' and p.free_with_purchase_id is null and p.included_with_purchase_id is null
       and p.amount_cents > 0 and p.stripe_session_id like 'cs\_live\_%'
    union all
    select p.bot_id, p.sold_version, true
      from public.purchases p join mine m on m.id = p.bot_id
      join public.purchases par on par.id = p.included_with_purchase_id
     where p.status = 'paid' and par.status = 'paid' and par.amount_cents > 0 and par.stripe_session_id like 'cs\_live\_%'
  ), frees as (
    select p.bot_id, count(*)::int n
      from public.purchases p join mine m on m.id = p.bot_id
      join public.purchases par on par.id = p.free_with_purchase_id
     where p.status = 'paid' and par.status = 'paid' and par.amount_cents > 0 and par.stripe_session_id like 'cs\_live\_%'
     group by p.bot_id
  ), byver as (
    select bot_id, sold_version, count(*)::int n from sales group by 1, 2
  ), vers as (
    select v.bot_id, jsonb_agg(jsonb_build_object('version', v.sold_version, 'sold', v.n,
      'changelog', (select r.changelog from public.bot_revisions r where r.bot_id = v.bot_id and r.version = v.sold_version limit 1))
      order by v.sold_version desc nulls last) j
    from byver v group by v.bot_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'bot_id', m.id, 'slug', m.slug, 'name', m.name, 'tier', m.tier, 'category', m.category, 'status', m.status, 'members_only', m.members_only, 'members_only', m.members_only,
      'price_cents', m.price_cents, 'default_price_cents', coalesce(m.default_price_cents, m.price_cents), 'icon_path', m.icon_path,
      'sold_total', coalesce((select count(*) from sales s where s.bot_id = m.id), 0),
      'sold_in_bundles', coalesce((select count(*) from sales s where s.bot_id = m.id and s.bundle), 0),
      'free_given', coalesce((select f.n from frees f where f.bot_id = m.id), 0),
      'versions', coalesce((select v.j from vers v where v.bot_id = m.id), '[]'::jsonb),
      'latest_version', private.latest_version(m.id),
      'revisions_free', m.revisions_free, 'revision_price_cents', m.revision_price_cents
    ) order by (m.tier = 'guardian') desc, m.name), '[]'::jsonb)
  into out from mine m;
  return jsonb_build_object('is_seller', private.is_seller(uid), 'owner', coalesce((select ms.comped from public.memberships ms where ms.user_id = uid), false), 'listings', out,
    'listing_cap', case when private.is_admin(uid) then null else 10 end, 'listed_count', private.listed_count(uid), 'pending_zip', private.has_pending_zip(uid));
end $function$
;

create or replace function public.set_my_bot_revision_pricing(p_bot_id uuid, p_free boolean, p_price_cents integer default null)
 returns jsonb language plpgsql security definer set search_path to '' as $$
declare uid uuid := auth.uid(); b record;
begin
  if uid is null then raise exception 'sign_in_required' using errcode = '42501'; end if;
  if p_free is null then raise exception 'bad_request' using errcode = '22023'; end if;
  if p_price_cents is not null and (p_price_cents < 50 or p_price_cents > 20000) then raise exception 'bad_price' using errcode = '22023'; end if;
  select * into b from public.bots where id = p_bot_id and designer_id = uid for update;
  if not found or b.is_test then raise exception 'not_your_bot' using errcode = '42501'; end if;
  if not private.is_seller(uid) then raise exception 'sellers_only' using errcode = '42501'; end if;
  if b.status <> 'approved' then raise exception 'not_live' using errcode = '22023'; end if;
  update public.bots set revisions_free = p_free, revision_price_cents = case when p_free then b.revision_price_cents else p_price_cents end where id = b.id;
  return jsonb_build_object('ok', true, 'revisions_free', p_free, 'revision_price_cents', case when p_free then b.revision_price_cents else p_price_cents end);
end $$;
revoke all on function public.set_my_bot_revision_pricing(uuid, boolean, integer) from public, anon;
grant execute on function public.set_my_bot_revision_pricing(uuid, boolean, integer) to authenticated;

create or replace view public.my_bot_revisions with (security_invoker = true) as
 SELECT o.bot_id, b.slug, o.version AS current_version, l.version AS latest_version, l.release_notes AS latest_notes,
    l.changelog AS latest_changelog, c.changelog AS current_changelog,
    b.revisions_free, coalesce(b.revision_price_cents, b.price_cents) AS revision_price_cents
   FROM public.owned_bot_revisions o
     JOIN public.bots b ON b.id = o.bot_id
     LEFT JOIN LATERAL ( SELECT r.version, r.release_notes, r.changelog FROM public.bot_revisions r
          WHERE r.bot_id = o.bot_id AND r.status = 'approved' ORDER BY r.version DESC LIMIT 1) l ON true
     LEFT JOIN LATERAL ( SELECT r.changelog FROM public.bot_revisions r WHERE r.bot_id = o.bot_id AND r.version = o.version LIMIT 1) c ON true
  WHERE o.user_id = ( SELECT auth.uid() AS uid);

-- members update any bot; anyone can take a newest revision the seller made free
create or replace function public.update_my_bots(p_bot_ids uuid[] default null::uuid[])
 returns integer language plpgsql security definer set search_path to '' as $$
declare uid uuid := auth.uid(); n integer; mem boolean;
begin
  if uid is null then raise exception 'sign_in_required'; end if;
  mem := private.is_member(uid);
  if not mem and not exists (select 1 from public.owned_bot_revisions o join public.bots b on b.id = o.bot_id
       where o.user_id = uid and b.revisions_free and (p_bot_ids is null or o.bot_id = any(p_bot_ids)) and private.latest_version(o.bot_id) > o.version) then
    raise exception 'membership_required';
  end if;
  with up as (
    update public.owned_bot_revisions o set version = private.latest_version(o.bot_id), updated_at = now()
      from public.bots b
     where b.id = o.bot_id and o.user_id = uid and (p_bot_ids is null or o.bot_id = any(p_bot_ids))
       and (mem or b.revisions_free)
       and private.latest_version(o.bot_id) > o.version returning 1)
  select count(*) into n from up;
  return n;
end $$;

-- 5) privacy-friendly page views: daily counts per page + daily unique visitors. No IPs stored: a salted hash
--    that rotates daily is kept only for today/yesterday (rate limit + unique count), then deleted.
create table if not exists public.page_views (day date not null, path text not null, views integer not null default 0, primary key (day, path));
create table if not exists public.site_visitors (day date primary key, visitors integer not null default 0);
alter table public.page_views enable row level security;
alter table public.site_visitors enable row level security;
revoke all on public.page_views, public.site_visitors from anon, authenticated;
create table if not exists private.pv_rate (day date not null, vh text not null, n integer not null default 0, primary key (day, vh));
create table if not exists private.pv_salt (id int primary key default 1, salt text not null);
insert into private.pv_salt (id, salt) values (1, encode(extensions.gen_random_bytes(24), 'hex')) on conflict (id) do nothing;

create or replace function public.track_view(p_path text) returns void
 language plpgsql security definer set search_path to '' as $$
declare d date := (now() at time zone 'America/Chicago')::date; ip text; h text; c integer;
begin
  if p_path is null or p_path !~ '^/[a-z0-9-]{0,40}(\.html)?$' then return; end if;
  ip := split_part(coalesce(current_setting('request.headers', true)::json->>'cf-connecting-ip',
                            current_setting('request.headers', true)::json->>'x-forwarded-for', 'unknown'), ',', 1);
  h := encode(extensions.digest(ip || '|' || d::text || '|' || (select salt from private.pv_salt where id = 1), 'sha256'), 'hex');
  insert into private.pv_rate as r (day, vh, n) values (d, h, 1)
    on conflict (day, vh) do update set n = r.n + 1 returning n into c;
  if c > 300 then return; end if;                           -- rate limit: 300 counted views per visitor per day
  if c = 1 then
    insert into public.site_visitors as s (day, visitors) values (d, 1) on conflict (day) do update set visitors = s.visitors + 1;
    delete from private.pv_rate where day < d - 1;
  end if;
  insert into public.page_views as p (day, path, views) values (d, p_path, 1) on conflict (day, path) do update set views = p.views + 1;
end $$;
revoke all on function public.track_view(text) from public;
grant execute on function public.track_view(text) to anon, authenticated;

-- 6) admin-only reads (Ken). Everyone else gets 'forbidden'.
create or replace function public.admin_site_stats(p_days integer default 30) returns jsonb
 language plpgsql stable security definer set search_path to '' as $$
declare n int := greatest(1, least(coalesce(p_days, 30), 365)); since date; out jsonb;
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden' using errcode = '42501'; end if;
  since := (now() at time zone 'America/Chicago')::date - (n - 1);
  select jsonb_build_object(
    'days', n,
    'signups_by_day', coalesce((select jsonb_agg(jsonb_build_object('day', d, 'n', c) order by d desc) from (
        select (u.created_at at time zone 'America/Chicago')::date d, count(*)::int c from auth.users u
         where (u.created_at at time zone 'America/Chicago')::date >= since group by 1) x), '[]'::jsonb),
    'accounts_total', (select count(*) from auth.users),
    'accounts_confirmed', (select count(*) from auth.users where email_confirmed_at is not null),
    'signups_in_range', (select count(*) from auth.users where (created_at at time zone 'America/Chicago')::date >= since),
    'members_active', (select count(*) from public.memberships m where m.status in ('active','trialing') and (m.current_period_end is null or m.current_period_end > now()) and coalesce(m.comped,false) = false),
    'members_by_plan', coalesce((select jsonb_object_agg(coalesce(plan,'member'), c) from (select m.plan, count(*)::int c from public.memberships m
        where m.status in ('active','trialing') and (m.current_period_end is null or m.current_period_end > now()) and coalesce(m.comped,false) = false group by 1) x), '{}'::jsonb),
    'members_canceling', (select count(*) from public.memberships m where m.status in ('active','trialing') and m.cancel_at_period_end and coalesce(m.comped,false) = false),
    'designers', (select count(*) from public.profiles where is_designer),
    'member_bots_listed', (select count(*) from public.bots where category = 'marketplace' and status = 'approved' and is_test = false),
    'submissions_waiting', (select count(*) from public.member_submissions where status in ('submitted','scanning','pass','needs_review')),
    'logos_waiting', (select count(*) from public.seller_logos where status = 'pending'),
    'visits_by_day', coalesce((select jsonb_agg(jsonb_build_object('day', d, 'views', v, 'visitors', coalesce((select s.visitors from public.site_visitors s where s.day = x.d), 0)) order by d desc)
        from (select day d, sum(views)::int v from public.page_views where day >= since group by 1) x), '[]'::jsonb),
    'top_pages', coalesce((select jsonb_agg(jsonb_build_object('path', path, 'views', v) order by v desc) from (
        select path, sum(views)::int v from public.page_views where day >= since group by 1 order by 2 desc limit 15) x), '[]'::jsonb),
    'visits_tracking_since', (select min(day) from public.page_views)
  ) into out;
  return out;
end $$;

create or replace function public.admin_sales_stats(p_days integer default 30) returns jsonb
 language plpgsql stable security definer set search_path to '' as $$
declare n int := greatest(1, least(coalesce(p_days, 30), 365)); since date; out jsonb;
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden' using errcode = '42501'; end if;
  since := (now() at time zone 'America/Chicago')::date - (n - 1);
  with paid as (
    select p.*, (p.created_at at time zone 'America/Chicago')::date d,
           (p.stripe_session_id like 'cs\_live\_%') live, (p.stripe_session_id like 'easter\_egg%') egg
      from public.purchases p where p.status = 'paid'
  ), orders as (   -- one row per checkout (parent rows: not a freebie / not included in a pack or horde)
    select * from paid where free_with_purchase_id is null and included_with_purchase_id is null
  ), orders_q as (
    select o.*, (select q.member from public.checkout_quotes q where q.user_id = o.user_id and q.expected_cents = o.amount_cents
                  and q.created_at <= o.created_at order by q.created_at desc limit 1) member_at_checkout
      from orders o where o.live and o.amount_cents > 0
  )
  select jsonb_build_object(
    'days', n,
    'revenue_all_time_cents', (select coalesce(sum(amount_cents),0) from orders where live),
    'orders_all_time', (select count(*) from orders where live and amount_cents > 0),
    'revenue_in_range_cents', (select coalesce(sum(amount_cents),0) from orders where live and d >= since),
    'orders_in_range', (select count(*) from orders where live and amount_cents > 0 and d >= since),
    'test_orders_all_time', (select count(*) from orders where not live and not egg and stripe_session_id is not null),
    'revenue_by_day', coalesce((select jsonb_agg(jsonb_build_object('day', d, 'orders', c, 'cents', s) order by d desc) from (
        select d, count(*)::int c, sum(amount_cents)::int s from orders where live and amount_cents > 0 and d >= since group by d) x), '[]'::jsonb),
    'top_bots', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'sold', c, 'cents', s) order by c desc, s desc) from (
        select b.name, count(*)::int c, sum(p.amount_cents)::int s from paid p join public.bots b on b.id = p.bot_id
         where (p.live or p.included_with_purchase_id is not null or p.free_with_purchase_id is not null) and not p.egg and p.d >= since
         group by b.name order by 2 desc, 3 desc limit 10) x), '[]'::jsonb),
    'packs', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'sold', c, 'cents', s) order by c desc) from (
        select coalesce(k.name, 'Pack') name, count(*)::int c, sum(o.amount_cents)::int s from orders o left join public.packs k on k.id = o.pack_id
         where o.live and o.pack_id is not null and o.d >= since group by 1) x), '[]'::jsonb),
    'built_hordes', (select jsonb_build_object('sold', count(*), 'cents', coalesce(sum(amount_cents),0)) from orders where live and custom_horde_id is not null and d >= since),
    'easter_eggs', (select jsonb_build_object('claims', count(distinct stripe_session_id), 'bots_given', count(*)) from paid where egg and d >= since),
    'free_bonus_bots', (select count(*) from paid where free_with_purchase_id is not null and d >= since),
    'members_vs_nonmembers', (select jsonb_build_object(
        'member_orders', count(*) filter (where member_at_checkout is true), 'member_cents', coalesce(sum(amount_cents) filter (where member_at_checkout is true),0),
        'nonmember_orders', count(*) filter (where member_at_checkout is false), 'nonmember_cents', coalesce(sum(amount_cents) filter (where member_at_checkout is false),0),
        'unknown_orders', count(*) filter (where member_at_checkout is null)) from orders_q where d >= since),
    'seller_payouts', coalesce((select jsonb_agg(jsonb_build_object('status', status, 'n', c, 'gross_cents', g, 'seller_cents', sc, 'bothorde_cents', g - sc - fe) order by status) from (
        select status, count(*)::int c, sum(gross_cents)::int g, sum(seller_cents)::int sc, sum(coalesce(fee_cents,0) + coalesce(tax_cents,0))::int fe
          from public.seller_earnings group by status) x), '[]'::jsonb)
  ) into out;
  return out;
end $$;
revoke all on function public.admin_site_stats(integer) from public, anon;
revoke all on function public.admin_sales_stats(integer) from public, anon;
grant execute on function public.admin_site_stats(integer) to authenticated;
grant execute on function public.admin_sales_stats(integer) to authenticated;

-- follow-up (applied same day): set_my_bot_revision_pricing caps the revision price at the bot's price (error bad_rev_price);
-- my_bot_revisions.revision_price_cents = least(coalesce(revision_price_cents, price_cents), price_cents).

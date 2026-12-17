-- BotHorde Dec 17 (b): X verification, seller switches, 2FA for seller uploads, virus-scan stage, public bot versions.

-- 1) admin switches (only the x-verify edge function writes them; everyone may read)
create table if not exists public.site_settings (key text primary key, value boolean not null default false, updated_at timestamptz not null default now());
alter table public.site_settings enable row level security;
drop policy if exists site_settings_read on public.site_settings;
create policy site_settings_read on public.site_settings for select to anon, authenticated using (true);
revoke insert, update, delete, truncate on public.site_settings from anon, authenticated;
insert into public.site_settings (key, value) values ('require_x_to_sell', false), ('require_blue_check', false), ('require_2fa_to_sell', false)
  on conflict (key) do nothing;
create or replace function private.setting(p_key text) returns boolean
 language sql stable security definer set search_path to '' as $$
  select coalesce((select s.value from public.site_settings s where s.key = p_key), false) $$;

-- 2) X verification (server-written only; a member can read their own row; the public sees the handle via member_listings)
create table if not exists public.x_verifications (
  user_id uuid primary key references auth.users(id) on delete cascade,
  x_user_id text not null unique,
  x_handle text not null,
  is_blue_verified boolean not null default false,
  verified_type text,
  verified_at timestamptz not null default now());
alter table public.x_verifications enable row level security;
drop policy if exists xv_select_own on public.x_verifications;
create policy xv_select_own on public.x_verifications for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete, truncate on public.x_verifications from anon, authenticated;

create table if not exists public.x_oauth_states (
  state text primary key, user_id uuid not null references auth.users(id) on delete cascade, verifier text not null,
  created_at timestamptz not null default now());
alter table public.x_oauth_states enable row level security;   -- no policies: service role only
revoke all on public.x_oauth_states from anon, authenticated;
create index if not exists x_oauth_states_user on public.x_oauth_states (user_id);

-- 3) virus-scan stage on member uploads
alter table public.member_submissions add column if not exists av_verdict text;
alter table public.member_submissions add column if not exists av_detail text;
alter table public.member_submissions add column if not exists av_engine text;
alter table public.member_submissions add column if not exists av_scanned_at timestamptz;
alter table public.member_submissions drop constraint if exists ms_av_verdict_chk;
alter table public.member_submissions add constraint ms_av_verdict_chk check (av_verdict is null or av_verdict in ('CLEAN','INFECTED','ERROR'));

-- 4) upload guard: members can't pre-fill scan results; 2FA code when 2FA is on; seller switches
create or replace function private.ms_before_insert() returns trigger
 language plpgsql security definer set search_path to '' as $$
begin
  -- scan / review fields are written by the server only
  new.scan_verdict := null; new.scan_report := null; new.art_verdict := null; new.member_summary := null; new.card_path := null;
  new.sha256 := null; new.bot_id := null; new.notes := null; new.reviewed_at := null; new.reviewed_by := null; new.scanned_at := null;
  new.art_files := '{}'; new.av_verdict := null; new.av_detail := null; new.av_engine := null; new.av_scanned_at := null;
  -- whoever turned 2FA on must have entered the code this session (aal2)
  if exists (select 1 from auth.mfa_factors f where f.user_id = new.user_id and f.status = 'verified')
     and coalesce((select auth.jwt() ->> 'aal'), '') <> 'aal2' then
    raise exception 'mfa_code_required' using errcode = 'check_violation', hint = 'Sign out and back in with your 2FA code.';
  end if;
  if private.is_admin(new.user_id) then return new; end if;            -- Ken's account is exempt
  if private.setting('require_x_to_sell') and not exists (
       select 1 from public.x_verifications x where x.user_id = new.user_id and (x.is_blue_verified or not private.setting('require_blue_check'))) then
    raise exception 'x_verification_required' using errcode = 'check_violation', hint = 'Verify your X account first.';
  end if;
  if private.setting('require_2fa_to_sell') and not exists (select 1 from auth.mfa_factors f where f.user_id = new.user_id and f.status = 'verified') then
    raise exception 'twofa_required' using errcode = 'check_violation', hint = 'Turn on two-factor sign-in first.';
  end if;
  if private.has_pending_zip(new.user_id) then
    raise exception 'one_pending_zip' using errcode = 'check_violation', hint = 'Wait until BotHorde reviews your current upload.';
  end if;
  if private.listed_count(new.user_id) >= 10 then
    raise exception 'listing_limit' using errcode = 'check_violation', hint = 'Sellers can have at most 10 bots listed.';
  end if;
  return new;
end $$;

-- 5) public listings carry the seller's verified X handle (badge + search)
create or replace view public.member_listings as
 SELECT b.id AS bot_id, b.slug, b.name, b.description, b.price_cents, b.designer_name AS seller_name, s.trade, s.art_files, s.card_path,
    (s.id)::text AS sub_id, sl.approved_path AS logo_path, s.updated_at AS listed_at, b.members_only,
    xv.x_handle, coalesce(xv.is_blue_verified, false) AS x_blue
   FROM bots b
     JOIN member_submissions s ON s.bot_id = b.id AND s.status = 'listed'::text
     LEFT JOIN seller_logos sl ON sl.user_id = b.designer_id AND sl.approved_path IS NOT NULL
     LEFT JOIN x_verifications xv ON xv.user_id = b.designer_id
  WHERE b.category = 'marketplace'::text AND b.status = 'approved'::text AND b.is_test = false AND private.is_seller(b.designer_id)
    AND (b.members_only = false OR private.is_member(auth.uid()));

-- 6) public latest version per bot, for versions.json (zip file name only, no storage paths, no members-only bots)
create or replace view public.bot_latest_versions as
 select b.slug, b.name, r.version, r.created_at as released_at, r.sha256, r.release_notes, b.category,
        regexp_replace(r.storage_path, '^.*/', '') as file_name, r.changelog
   from public.bots b
   join lateral (select v.version, v.created_at, v.sha256, v.release_notes, v.storage_path, v.changelog from public.bot_revisions v
                  where v.bot_id = b.id and v.status = 'approved' order by v.version desc limit 1) r on true
  where b.status = 'approved' and b.is_test = false and b.members_only = false;
grant select on public.bot_latest_versions to anon, authenticated;

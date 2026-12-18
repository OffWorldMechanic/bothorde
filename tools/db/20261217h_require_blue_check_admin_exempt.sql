-- JAR-36: require a blue check for all sellers, except admin accounts (public.admins).
-- Enforcement audit (Dec 17, 2026): both enforcement points already exempt admins.
--   1) DB: trigger ms_guard_insert -> private.ms_before_insert() returns early for
--      private.is_admin(new.user_id) (= exists in public.admins) before the X / blue-check check.
--   2) Edge: marketplace admin_decide skips the X / blue-check / 2FA sale-gate checks when
--      isAdminUser(sub.user_id) (public.admins).
-- This migration records that exemption explicitly next to the blue-check rule and turns it on.
create or replace function private.ms_before_insert()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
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
  -- X verification (and blue check when require_blue_check is on); admins in public.admins are exempt (returned above)
  if private.setting('require_x_to_sell') and not exists (select 1 from public.admins a where a.user_id = new.user_id) and not exists (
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
end $function$;

update public.site_settings set value = true, updated_at = now() where key = 'require_blue_check';

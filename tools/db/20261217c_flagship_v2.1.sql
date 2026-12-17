-- BotHorde flagship 8, Dec 17 2026: Sloane v1.3 (r2.3.0) and Rocco, Washington, Clyde, Shelby, Amara, Jimmy, Onkel Adler v1.2 (r2.2.0).
-- Same approach as r2.1.0: one approved bot_revisions row per bot (next version number), idempotent (skips if the path is already registered).
-- Does NOT touch owned_bot_revisions: existing owners stay on the revision they own; members move up via the newest-revision download,
-- and past buyers follow each bot's revisions_free / revision_price_cents setting. Prices unchanged.
-- Files were uploaded to the private bot-zips bucket first; aborts unless all 8 exist.
-- APPLIED Dec 17 2026.
begin;
do $$
declare n int;
begin
  select count(*) into n from storage.objects where bucket_id='bot-zips' and name in (
    'amara-okafor-chef-from-houston/r2.2.0/BotHorde-Guardian-Amara-v1.2.zip',
    'farmer-from-georgia/r2.2.0/BotHorde-Guardian-Clyde-v1.2.zip',
    'george-washington-historical-portrayal/r2.2.0/BotHorde-Guardian-Washington-v1.2.zip',
    'guardian-onkel-adler/r2.2.0/BotHorde-Guardian-Onkel-Adler-v1.2.zip',
    'guardian-sloane/r2.3.0/BotHorde-Guardian-Sloane-v1.3.zip',
    'jimmy-from-las-vegas/r2.2.0/BotHorde-Guardian-Jimmy-v1.2.zip',
    'rocco-the-thrift-raccoon-from-reno/r2.2.0/BotHorde-Guardian-Rocco-v1.2.zip',
    'trainer-from-west-texas/r2.2.0/BotHorde-Guardian-Shelby-v1.2.zip');
  if n <> 8 then raise exception 'Expected 8 flagship files in bot-zips, found %', n; end if;
end $$;
with v(slug,path,sha,cl,notes) as (values
('amara-okafor-chef-from-houston','amara-okafor-chef-from-houston/r2.2.0/BotHorde-Guardian-Amara-v1.2.zip','c9179d2222b9bd6fa11cacecd7c5c932a21739dd9ef67bb883f18214998028e0',
 'Guardian Amara v1.2 (r2.2.0): new shared core (conscience every reply, 13 new shared skills, usage tiers), new v2 art, stat card on metrics 2.1',
 'Version 1.2: Conscience every reply: 14 quick yes/no gates, each naming the skills a yes opens, with rule one saved in memory only after a short confirm at install. 13 new shared skills: one-on-one and group chat, one helpful offer, low/mid/high usage tiers, personality knobs, and growing her own skills on your yes. Upgrades now only add and keep what she has learned. Shorter install card with the conscience first. New v2 icon and animation art from BotHorde - Art. Stat card on metrics 2.1, with the new Art bar.'),
('farmer-from-georgia','farmer-from-georgia/r2.2.0/BotHorde-Guardian-Clyde-v1.2.zip','c827a51f13c2f8c5096b7f5af19ec9041a23e88ac59c20d404e8a8b411d5f6d1',
 'Guardian Clyde v1.2 (r2.2.0): new shared core (conscience every reply, 13 new shared skills, usage tiers), new v2 art, stat card on metrics 2.1',
 'Version 1.2: Conscience every reply: 14 quick yes/no gates, each naming the skills a yes opens, with rule one saved in memory only after a short confirm at install. 13 new shared skills: one-on-one and group chat, one helpful offer, low/mid/high usage tiers, personality knobs, and growing his own skills on your yes. Upgrades now only add and keep what he has learned. Shorter install card with the conscience first. New v2 icon and animation art from BotHorde - Art. Stat card on metrics 2.1, with the new Art bar.'),
('george-washington-historical-portrayal','george-washington-historical-portrayal/r2.2.0/BotHorde-Guardian-Washington-v1.2.zip','ec4c3692df7dcd7ce71a2a2dc3486e6732394db6219c73bc7328a6bcc3498a5b',
 'Guardian Washington v1.2 (r2.2.0): new shared core (conscience every reply, 13 new shared skills, usage tiers), new v2 art, stat card on metrics 2.1',
 'Version 1.2: Conscience every reply: 14 quick yes/no gates, each naming the skills a yes opens, with rule one saved in memory only after a short confirm at install. 13 new shared skills: one-on-one and group chat, one helpful offer, low/mid/high usage tiers, personality knobs, and growing his own skills on your yes. Upgrades now only add and keep what he has learned. Shorter install card with the conscience first. New v2 icon and animation art from BotHorde - Art. Stat card on metrics 2.1, with the new Art bar.'),
('guardian-onkel-adler','guardian-onkel-adler/r2.2.0/BotHorde-Guardian-Onkel-Adler-v1.2.zip','97331ac88843d61f819665084ce6a897dc9e77f5e55354e9deef2976abca360e',
 'Guardian Onkel Adler v1.2 (r2.2.0): new shared core (conscience every reply, 13 new shared skills, usage tiers), new v2 art, stat card on metrics 2.1',
 'Version 1.2: Conscience every reply: 14 quick yes/no gates, each naming the skills a yes opens, with rule one saved in memory only after a short confirm at install. 13 new shared skills: one-on-one and group chat, one helpful offer, low/mid/high usage tiers, personality knobs, and growing his own skills on your yes. Upgrades now only add and keep what he has learned. Shorter install card with the conscience first. New v2 icon and animation art from BotHorde - Art. Stat card on metrics 2.1, with the new Art bar.'),
('guardian-sloane','guardian-sloane/r2.3.0/BotHorde-Guardian-Sloane-v1.3.zip','f0a7c9129f88d8d7a71721e7e0ffa73b9ca02047103d7bb946f22af0d583fdc0',
 'Guardian Sloane v1.3 (r2.3.0): new shared core (conscience every reply, 13 new shared skills, usage tiers), new v2 art, stat card on metrics 2.1',
 'Version 1.3: Conscience every reply: 14 quick yes/no gates, each naming the skills a yes opens, with rule one saved in memory only after a short confirm at install. 13 new shared skills: one-on-one and group chat, one helpful offer, low/mid/high usage tiers, personality knobs, and growing her own skills on your yes. Upgrades now only add and keep what she has learned. Shorter install card with the conscience first. Stat card on metrics 2.1, with the new Art bar. New v2 art from BotHorde - Art.'),
('jimmy-from-las-vegas','jimmy-from-las-vegas/r2.2.0/BotHorde-Guardian-Jimmy-v1.2.zip','3b7e2b290dce98dd9cbca91345644d8aa122f7224d4d0c96de6436f12d84929e',
 'Guardian Jimmy v1.2 (r2.2.0): new shared core (conscience every reply, 13 new shared skills, usage tiers), new v2 art, stat card on metrics 2.1',
 'Version 1.2: Conscience every reply: 14 quick yes/no gates, each naming the skills a yes opens, with rule one saved in memory only after a short confirm at install. 13 new shared skills: one-on-one and group chat, one helpful offer, low/mid/high usage tiers, personality knobs, and growing his own skills on your yes. Upgrades now only add and keep what he has learned. Shorter install card with the conscience first. New v2 icon and animation art from BotHorde - Art. Stat card on metrics 2.1, with the new Art bar.'),
('rocco-the-thrift-raccoon-from-reno','rocco-the-thrift-raccoon-from-reno/r2.2.0/BotHorde-Guardian-Rocco-v1.2.zip','6aa245cc1f46fa360c33d8c2eb32ee43081211e82e62237909bd63b520a46de2',
 'Guardian Rocco v1.2 (r2.2.0): new shared core (conscience every reply, 13 new shared skills, usage tiers), new v2 art, stat card on metrics 2.1',
 'Version 1.2: Conscience every reply: 14 quick yes/no gates, each naming the skills a yes opens, with rule one saved in memory only after a short confirm at install. 13 new shared skills: one-on-one and group chat, one helpful offer, low/mid/high usage tiers, personality knobs, and growing his own skills on your yes. Upgrades now only add and keep what he has learned. Shorter install card with the conscience first. New v2 icon and animation art from BotHorde - Art. Stat card on metrics 2.1, with the new Art bar.'),
('trainer-from-west-texas','trainer-from-west-texas/r2.2.0/BotHorde-Guardian-Shelby-v1.2.zip','5ed0842dc5f770b3188b39b7e169b1714401e7780cec638b2642fd421740cd81',
 'Guardian Shelby v1.2 (r2.2.0): new shared core (conscience every reply, 13 new shared skills, usage tiers), new v2 art, stat card on metrics 2.1',
 'Version 1.2: Conscience every reply: 14 quick yes/no gates, each naming the skills a yes opens, with rule one saved in memory only after a short confirm at install. 13 new shared skills: one-on-one and group chat, one helpful offer, low/mid/high usage tiers, personality knobs, and growing her own skills on your yes. Upgrades now only add and keep what she has learned. Shorter install card with the conscience first. New v2 icon and animation art from BotHorde - Art. Stat card on metrics 2.1, with the new Art bar.')
)
insert into public.bot_revisions (bot_id, version, changelog, release_notes, sha256, storage_path, status)
select b.id, coalesce((select max(version) from public.bot_revisions r where r.bot_id=b.id),0)+1,
 v.cl, v.notes, v.sha, v.path, 'approved'
from v join public.bots b on b.slug=v.slug
where not exists (select 1 from public.bot_revisions r where r.bot_id=b.id and r.storage_path=v.path);
commit;

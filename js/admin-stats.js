/* BotHorde admin screens (Dec 17, Ken): "Site analytics" and "Sales data" on admin.html.
   Pure reads: public.admin_site_stats / public.admin_sales_stats check public.admins on the server, so anyone else
   gets "forbidden" and sees nothing. No bot usage needed: Ken opens the page and the numbers load. */
(function () {
  if (!window.BH) return;
  const $ = id => document.getElementById(id);
  const esc = s => BH.esc(String(s == null ? '' : s));
  const money = c => '$' + (Number(c || 0) / 100).toFixed(2);
  const num = n => Number(n || 0).toLocaleString('en-US');
  const day = d => { try { return new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); } catch (e) { return esc(d); } };
  function token() { try { const v = JSON.parse(localStorage.getItem('sb-zfejbroayaodtutktvvz-auth-token') || 'null'); return v && v.access_token || ''; } catch (e) { return ''; } }
  async function rpc(name, body) {
    const r = await fetch(BH.SB_URL + '/rest/v1/rpc/' + name, { method: 'POST', credentials: 'omit', cache: 'no-store',
      headers: { apikey: BH.SB_KEY, Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body || {}) });
    const j = await r.json().catch(() => null);
    if (!r.ok) throw new Error((j && j.message) || String(r.status));
    return j;
  }
  const tile = (label, value, sub) => `<div class="ad-tile"><span class="fine">${esc(label)}</span><b>${value}</b>${sub ? `<span class="fine">${sub}</span>` : ''}</div>`;
  const table = (head, rows) => rows.length ? `<div class="mk-tw"><table class="mk-tbl"><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>` : '<p class="fine">Nothing yet.</p>';
  const bars = (rows, key) => { const max = Math.max(1, ...rows.map(r => Number(r[key]) || 0)); return (r) => `<span class="ad-bar" style="width:${Math.round((Number(r[key]) || 0) / max * 100)}%"></span>`; };

  async function site(days) {
    const el = $('adSite'); el.innerHTML = '<p class="fine">Loading…</p>';
    let s; try { s = await rpc('admin_site_stats', { p_days: days }); } catch (e) { el.innerHTML = '<p>This page is for BotHorde admins only.</p>'; return; }
    const plans = s.members_by_plan || {};
    const vb = bars(s.visits_by_day || [], 'views'), sb = bars(s.signups_by_day || [], 'n');
    el.innerHTML = `<div class="ad-tiles">
        ${tile('Accounts', num(s.accounts_total), num(s.accounts_confirmed) + ' confirmed email')}
        ${tile('New sign-ups', num(s.signups_in_range), 'last ' + s.days + ' days')}
        ${tile('Active paying members', num(s.members_active), Object.keys(plans).map(k => esc(k) + ': ' + num(plans[k])).join(' · ') || 'none yet')}
        ${tile('Canceling at period end', num(s.members_canceling))}
        ${tile('Designers', num(s.designers))}
        ${tile('Member bots listed', num(s.member_bots_listed), num(s.submissions_waiting) + ' zips + ' + num(s.logos_waiting) + ' logos waiting')}
      </div>
      <h3>Visits</h3>
      <p class="fine">Privacy-friendly counter: page views per day and unique visitors per day. No IP addresses or cookies are kept.${s.visits_tracking_since ? ' Counting since ' + day(s.visits_tracking_since) + '.' : ' Counting starts with the next visit.'}</p>
      ${table(['Day', 'Page views', 'Visitors', ''], (s.visits_by_day || []).map(r => [day(r.day), num(r.views), num(r.visitors), vb(r)]))}
      <h3>Top pages</h3>
      ${table(['Page', 'Views'], (s.top_pages || []).map(r => [esc(r.path), num(r.views)]))}
      <h3>New sign-ups by day</h3>
      ${table(['Day', 'Sign-ups', ''], (s.signups_by_day || []).map(r => [day(r.day), num(r.n), sb(r)]))}`;
  }

  async function sales(days) {
    const el = $('adSales'); el.innerHTML = '<p class="fine">Loading…</p>';
    let s; try { s = await rpc('admin_sales_stats', { p_days: days }); } catch (e) { el.innerHTML = '<p>This page is for BotHorde admins only.</p>'; return; }
    const mv = s.members_vs_nonmembers || {}, eg = s.easter_eggs || {}, bh = s.built_hordes || {};
    const rb = bars(s.revenue_by_day || [], 'cents');
    el.innerHTML = `<div class="ad-tiles">
        ${tile('Revenue, last ' + s.days + ' days', money(s.revenue_in_range_cents), num(s.orders_in_range) + ' orders')}
        ${tile('Revenue, all time', money(s.revenue_all_time_cents), num(s.orders_all_time) + ' orders')}
        ${tile('Members at checkout', num(mv.member_orders) + ' orders', money(mv.member_cents))}
        ${tile('Non-members at checkout', num(mv.nonmember_orders) + ' orders', money(mv.nonmember_cents))}
        ${tile('Easter eggs claimed', num(eg.claims), num(eg.bots_given) + ' free bots given')}
        ${tile('Built hordes', num(bh.sold), money(bh.cents))}
      </div>
      <p class="fine">Live Stripe sales only (test checkouts and $0 Easter eggs are not revenue). Bot sales, not memberships: membership money shows in Stripe.${mv.unknown_orders ? ' ' + num(mv.unknown_orders) + ' older orders could not be matched to member or non-member.' : ''}</p>
      <h3>Revenue by day</h3>
      ${table(['Day', 'Orders', 'Revenue', ''], (s.revenue_by_day || []).map(r => [day(r.day), num(r.orders), money(r.cents), rb(r)]))}
      <h3>Top bots</h3>
      ${table(['Bot', 'Sold', 'Revenue'], (s.top_bots || []).map(r => [esc(r.name), num(r.sold), money(r.cents)]))}
      <p class="fine">"Sold" counts every copy delivered: single sales plus bots inside packs, hordes and free bonus picks (those show $0 here; the money is on the pack or horde order).</p>
      <h3>Packs</h3>
      ${table(['Pack', 'Sold', 'Revenue'], (s.packs || []).map(r => [esc(r.name), num(r.sold), money(r.cents)]))}
      <h3>Seller payouts</h3>
      ${table(['Status', 'Sales', 'Gross', 'Sellers get (75%)', 'BotHorde keeps'], (s.seller_payouts || []).map(r => [esc(r.status), num(r.n), money(r.gross_cents), money(r.seller_cents), money(r.bothorde_cents)]))}`;
  }

  const tabs = document.querySelectorAll('[data-ad-tab]');
  if (!tabs.length) return;
  const loaded = {};
  function show(name) {
    tabs.forEach(t => { const on = t.dataset.adTab === name; t.setAttribute('aria-selected', on); t.classList.toggle('pink', on); t.classList.toggle('ghost', !on); });
    document.querySelectorAll('[data-ad-panel]').forEach(p => { p.hidden = p.dataset.adPanel !== name; });
    const days = Number(($('adDays') || {}).value || 30);
    if (name === 'site' && loaded.site !== days) { loaded.site = days; site(days); }
    if (name === 'sales' && loaded.sales !== days) { loaded.sales = days; sales(days); }
    try { history.replaceState(null, '', '#' + name); } catch (e) {}
  }
  tabs.forEach(t => t.addEventListener('click', () => show(t.dataset.adTab)));
  const dd = $('adDays'); if (dd) dd.addEventListener('change', () => { const cur = document.querySelector('[data-ad-tab][aria-selected="true"]'); show(cur ? cur.dataset.adTab : 'queue'); });
  const h = location.hash.replace('#', '');
  show(['site', 'sales'].includes(h) ? h : 'queue');
})();

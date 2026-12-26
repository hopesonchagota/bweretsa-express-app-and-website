// A tiny in-memory stand-in for Supabase, used only for browser smoke tests.
(function () {
  const uid = () => crypto.randomUUID();
  const now = () => new Date().toISOString();
  const KEY = 'mock_db_v1';
  const seed = () => {
    const owner = uid(), cust = uid(), cat = uid(), ord = uid();
    const c1 = uid(), c2 = uid(), c3 = uid();
    const mk = (id, user, name, email, role, code) => ({ id, user_id: user, customer_code: code, name, email, phone: '0999000111', type: 'individual', business_name: null, default_delivery_place: 'Bunda trading centre', role, loyalty_override: null, account_status: 'active', welcome_video_seen: true, created_at: now() });
    const p = (name, category, market, unit, extra = {}) => ({ id: uid(), category_id: category, name, description: name + ' description', unit, image_url: null, market, availability: 'available', guide_price: null, active: true, sort: 1, created_at: now(), ...extra });
    const cA = uid(), cB = uid();
    const customers = [mk(c1, owner, 'Hopeson Owner', 'owner@bx.test', 'owner', 'BX-0001'), mk(c2, cust, 'Chikondi Customer', 'cust@bx.test', 'customer', 'BX-0002'), mk(c3, 'u-cat', 'Cathy Catalogue', 'cat@bx.test', 'catalogue_staff', 'BX-0003')];
    return {
      users: [{ id: owner, email: 'owner@bx.test', password: 'pass1234' }, { id: cust, email: 'cust@bx.test', password: 'pass1234' }, { id: 'u-cat', email: 'cat@bx.test', password: 'pass1234' }],
      settings: Object.entries({ fare_setting: 'average', customer_fee_share: '0.5', whatsapp_order_number: '0988609202', whatsapp_handoff: 'on', collection_enabled: 'off', show_fee_estimate: 'on', contact_phone: '0897470024', contact_email: '', service_notes: 'Orders are bought at the market.', payment_instructions: 'Pay the owner directly, outside the app.', banner_text: '', quick_replies: 'Order received, thank you.||On the way.', intro_video_source: 'none', loyalty_window_days: '90', working_days_total: '21', flyers_total_budget: '5000', bags_total_budget: '5000', site_url: '' }).map(([key, value]) => ({ key, value })),
      markets: [{ key: 'mitundu', name: 'Mitundu Market', route_group: 'mitundu', active: true, sort: 1 }, { key: 'town', name: 'Lilongwe Town', route_group: 'town', active: true, sort: 2 }, { key: 'other', name: 'Other place', route_group: 'other', active: true, sort: 3 }],
      fares: [['bunda_to_mitundu', 'Bunda to Mitundu', 3000, 4000], ['mitundu_to_bunda', 'Mitundu to Bunda', 3000, 4000], ['bunda_to_town', 'Bunda to Town', 5000, 6000], ['town_to_bunda', 'Town to Bunda', 5000, 6000], ['town_to_mitundu', 'Town to Mitundu', 5000, 6000]].map(([leg, label, cheap, normal]) => ({ leg, label, cheap, normal })),
      loyalty_levels: [['New', 0, 0], ['Regular', 3, 5], ['Loyal', 6, 10], ['Gold', 10, 15]].map(([name, min_orders, discount_percent]) => ({ id: uid(), name, min_orders, discount_percent })),
      items_catalog: [], categories: [{ id: cat, name: 'Food items', image_url: null, sort: 1, active: true }, { id: cA, name: 'Household goods', image_url: null, sort: 2, active: true }],
      products: [p('Irish potatoes', cat, 'mitundu', 'kg'), p('Cooking oil', cat, 'town', 'litre'), p('Sold out thing', cA, 'town', 'piece', { availability: 'out' })],
      customers, orders: [], order_items: [], order_status_history: [], conversations: customers.map((c) => ({ id: uid(), customer_id: c.id, order_id: null, last_message_at: now(), unread_for_customer: 0, unread_for_owner: 0 })), messages: [], notifications: [], payments: [], feedback: [],
      testimonials: [], gallery: [], partners: [{ id: uid(), business_name: 'Chef Manz', description: 'Boiled potatoes', logo_url: null, customer_id: null, show_publicly: true }], standing_orders: [], trips: [], product_internal: [], customer_notes: [], order_staff_notes: [], privacy_requests: [], audit_log: [],
      public_reviews: [], public_rating: [{ average: 0, total: 0 }],
    };
  };
  const db = JSON.parse(localStorage.getItem(KEY) || 'null') || seed();
  const save = () => localStorage.setItem(KEY, JSON.stringify(db));
  const rolesFor = () => { const s = JSON.parse(localStorage.getItem('mock_session') || 'null'); const c = s && db.customers.find((x) => x.user_id === s.user.id); return c ? c.role : 'customer'; };
  const listeners = [];
  const session = () => JSON.parse(localStorage.getItem('mock_session') || 'null');
  const fee = (markets) => (markets.includes('mitundu') ? 3500 : 0) + (markets.includes('town') ? 5500 : 0);

  function afterInsert(table, row) {
    if (table === 'customers') { row.customer_code = row.customer_code || 'BX-' + String(db.customers.length + 1).padStart(4, '0'); db.conversations.push({ id: uid(), customer_id: row.id, order_id: null, last_message_at: now(), unread_for_customer: 0, unread_for_owner: 0 }); }
    if (table === 'orders') {
      const s = session(); const me = db.customers.find((c) => c.user_id === s.user.id);
      row.order_code = 'BX-ORD-' + String(db.orders.length + 1).padStart(4, '0'); row.status = 'new'; row.whatsapp_received = false;
      row.base_fee = fee(row.markets || []); row.discount_percent = row.discount_percent ?? 0; row.discount_amount = 0; row.extra_fee = 0; row.total_service_fee = row.base_fee;
      row.route_type = (row.markets || []).includes('mitundu') && (row.markets || []).includes('town') ? 'route3' : (row.markets || []).includes('mitundu') ? 'route1' : (row.markets || []).includes('town') ? 'route2' : null;
      row.created_by = row.created_by || 'customer'; row.created_at = now(); row.customer_id = row.customer_id || me.id;
      db.order_status_history.push({ id: uid(), order_id: row.id, status: 'new', message: null, changed_at: now() });
      const conv = { id: uid(), customer_id: row.customer_id, order_id: row.id, last_message_at: now(), unread_for_customer: 0, unread_for_owner: 0 }; db.conversations.push(conv);
      db.messages.push({ id: uid(), conversation_id: conv.id, sender: 'system', body: 'Order ' + row.order_code + ' has been received and is pending.', sent_at: now(), read_at: null, hidden: false });
    }
  }
  const parseIn = (v) => String(v).replace(/[()]/g, '').split(',');

  function builder(table) {
    let op = 'select', filters = [], ord = [], lim = null, rng = null, single = null, payload = null, conflict = null, count = null, head = false;
    const q = {
      select(cols, o) { if (op === 'select') { count = o && o.count; head = o && o.head; } else { op = op + ':ret'; } return q; },
      insert(p) { op = 'insert'; payload = p; return q; }, update(p) { op = 'update'; payload = p; return q; }, delete() { op = 'delete'; return q; },
      upsert(p, o) { op = 'upsert'; payload = p; conflict = o && o.onConflict; return q; },
      eq(c, v) { filters.push((r) => r[c] === v); return q; }, neq(c, v) { filters.push((r) => r[c] !== v); return q; },
      in(c, a) { filters.push((r) => a.includes(r[c])); return q; }, gte(c, v) { filters.push((r) => r[c] >= v); return q; }, lte(c, v) { filters.push((r) => r[c] <= v); return q; },
      not(c, o, v) { if (o === 'in') { const l = parseIn(v); filters.push((r) => !l.includes(r[c])); } return q; },
      order(c, o) { ord.push([c, !(o && o.ascending === false)]); return q; }, limit(n) { lim = n; return q; }, range(a, b) { rng = [a, b]; return q; },
      maybeSingle() { single = 'maybe'; return q; }, single() { single = 'one'; return q; },
      then(res, rej) { return Promise.resolve().then(run).then(res, rej); },
    };
    function run() {
      const t = db[table]; if (!t) return { data: null, error: { message: 'Unknown table ' + table } };
      const base = op.split(':')[0];
      let out;
      if (base === 'insert' || base === 'upsert') {
        const rows = (Array.isArray(payload) ? payload : [payload]).map((p) => ({ id: uid(), ...p }));
        out = rows.map((r) => {
          if (base === 'upsert') { const key = conflict || 'id'; const hit = t.find((x) => x[key] === r[key]); if (hit) { Object.assign(hit, r, { id: hit.id }); return hit; } }
          if (table === 'products' && !r.category_id) r.category_id = null;
          afterInsert(table, r); t.push(r); return r;
        });
        save();
      } else if (base === 'update') { out = t.filter((r) => filters.every((f) => f(r))); out.forEach((r) => Object.assign(r, payload)); save(); }
      else if (base === 'delete') { out = t.filter((r) => filters.every((f) => f(r))); db[table] = t.filter((r) => !out.includes(r)); save(); }
      else {
        out = t.filter((r) => filters.every((f) => f(r)));
        ord.slice().reverse().forEach(([c, asc]) => out.sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (asc ? 1 : -1)));
        if (count) { if (head) return { data: null, error: null, count: out.length }; }
        if (rng) out = out.slice(rng[0], rng[1] + 1); if (lim !== null) out = out.slice(0, lim);
        if (count) return { data: out, error: null, count: out.length };
      }
      if (single) { if (out.length === 0) return single === 'one' ? { data: null, error: { message: 'No rows' } } : { data: null, error: null }; return { data: out[0], error: null }; }
      return { data: out, error: null };
    }
    return q;
  }
  const rpcs = {
    my_loyalty: () => ({ completed: 0, level: 'New', discount: 0, next_level: 'Regular', orders_to_next: 3 }),
    mark_conversation_read: () => null, log_event: () => null, cancel_order: (a) => { const o = db.orders.find((x) => x.id === a.p_order); if (o && ['new', 'confirmed'].includes(o.status)) { o.status = 'cancelled'; save(); return true; } return false; },
    update_order_status: (a) => {
      const role = rolesFor(); if (!['owner', 'manager', 'order_staff'].includes(role)) throw new Error('You are not allowed to update orders');
      const o = db.orders.find((x) => x.id === a.p_order); o.status = a.p_status; if (a.p_received != null) o.whatsapp_received = a.p_received;
      db.order_status_history.push({ id: uid(), order_id: o.id, status: a.p_status, message: a.p_message || null, changed_at: now() });
      if (a.p_internal) db.order_staff_notes.push({ id: uid(), order_id: o.id, note: a.p_internal, created_at: now() });
      const c = db.customers.find((x) => x.id === o.customer_id); if (c && c.user_id) db.notifications.push({ id: uid(), user_id: c.user_id, type: 'status', text: 'Order ' + o.order_code + ' is now ' + a.p_status, link: '#/account/orders/' + o.id, read: false, created_at: now() });
      save(); return null;
    },
    mark_paid: (a) => { const o = db.orders.find((x) => x.id === a.p_order); o.status = 'paid'; db.payments.push({ id: uid(), order_id: o.id, method: a.p_method, amount_received: a.p_amount, received_at: now(), reference_note: a.p_note }); save(); return null; },
    customer_stats: () => db.customers.map((c) => ({ customer_id: c.id, orders_total: db.orders.filter((o) => o.customer_id === c.id).length, completed: 0, completed_window: 0, last_order: null })),
    popular_items: () => [], generate_standing_orders: () => 0, set_staff_role: (a) => { const c = db.customers.find((x) => x.email === a.p_email); if (!c) throw new Error('No account with that email.'); c.role = a.p_role; save(); return null; }, merge_customers: () => null,
  };
  const client = {
    from: (t) => builder(t),
    rpc: (name, args) => { try { return Promise.resolve({ data: rpcs[name](args || {}), error: null }); } catch (e) { return Promise.resolve({ data: null, error: { message: e.message } }); } },
    channel: () => { const ch = { on: () => ch, subscribe: () => ch }; return ch; }, removeChannel: () => {},
    storage: { from: (b) => ({ upload: async (path) => ({ data: { path }, error: null }), getPublicUrl: (p) => ({ data: { publicUrl: 'https://mock.local/' + b + '/' + p } }), createSignedUrl: async (p) => ({ data: { signedUrl: 'https://mock.local/signed/' + p }, error: null }), remove: async () => ({ error: null }) }) },
    auth: {
      getSession: async () => ({ data: { session: session() } }),
      onAuthStateChange: (cb) => { listeners.push(cb); return { data: { subscription: { unsubscribe() {} } } }; },
      signInWithPassword: async ({ email, password }) => {
        const u = db.users.find((x) => x.email === email && x.password === password); if (!u) return { data: {}, error: { message: 'Invalid login credentials' } };
        const s = { user: { id: u.id, email: u.email } }; localStorage.setItem('mock_session', JSON.stringify(s)); listeners.forEach((l) => l('SIGNED_IN', s)); return { data: { user: s.user, session: s }, error: null };
      },
      signUp: async ({ email, password, options }) => {
        if (db.users.some((x) => x.email === email)) return { data: {}, error: { message: 'User already registered' } };
        const id = uid(); db.users.push({ id, email, password }); const m = (options && options.data) || {};
        const row = { id: uid(), user_id: id, name: m.name, email, phone: m.phone, type: m.type, business_name: m.business_name, default_delivery_place: m.delivery_place, role: 'customer', account_status: 'active', welcome_video_seen: false, created_at: now() }; afterInsert('customers', row); db.customers.push(row); save();
        return { data: { user: { id, email }, session: null }, error: null };
      },
      signOut: async () => { localStorage.removeItem('mock_session'); listeners.forEach((l) => l('SIGNED_OUT', null)); return { error: null }; },
      updateUser: async () => ({ error: null }), resetPasswordForEmail: async () => ({ error: null }),
    },
  };
  window.__mockdb = db;
  window.supabase = { createClient: () => client };
})();

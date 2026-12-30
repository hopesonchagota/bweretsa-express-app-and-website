-- =====================================================================
-- BWERETSA EXPRESS: DATABASE SETUP FOR SUPABASE
-- Paste this whole file into Supabase > SQL Editor > New query > Run.
-- It is safe to run again: it will not delete your data.
-- =====================================================================

create extension if not exists pgcrypto;
create sequence if not exists public.customer_code_seq;
create sequence if not exists public.order_code_seq;

-- ---------------------------------------------------------------------
-- 1. TABLES
-- ---------------------------------------------------------------------
create table if not exists public.settings (key text primary key, value text not null default '');

create table if not exists public.markets (
  key text primary key, name text not null,
  route_group text not null check (route_group in ('mitundu','town','pickup','other')),
  active boolean not null default true, sort int not null default 0);

create table if not exists public.fares (leg text primary key, label text not null, cheap numeric not null, normal numeric not null);

create table if not exists public.loyalty_levels (
  id uuid primary key default gen_random_uuid(), name text not null,
  min_orders int not null unique, discount_percent numeric not null default 0);

create table if not exists public.items_catalog (
  id uuid primary key default gen_random_uuid(), name text not null unique, synonyms text,
  default_unit text, default_market text, active boolean not null default true);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(), name text not null unique, image_url text,
  sort int not null default 0, active boolean not null default true, created_at timestamptz not null default now());

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories(id) on delete set null,
  name text not null, description text, unit text, image_url text, market text,
  availability text not null default 'available' check (availability in ('available','limited','out')),
  guide_price numeric, active boolean not null default true, sort int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index if not exists products_category_idx on public.products(category_id);

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  customer_code text unique,
  name text not null, email text, phone text,
  type text not null default 'individual' check (type in ('individual','business')),
  business_name text, default_delivery_place text,
  role text not null default 'customer' check (role in ('customer','owner','manager','order_staff','catalogue_staff')),
  loyalty_override numeric,
  account_status text not null default 'active' check (account_status in ('active','disabled')),
  welcome_video_seen boolean not null default false, welcome_video_seen_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create unique index if not exists customers_email_unique on public.customers (lower(email)) where email is not null;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_code text unique,
  customer_id uuid not null references public.customers(id) on delete restrict,
  status text not null default 'new' check (status in ('new','confirmed','bought','on_the_way','delivered','paid','cancelled')),
  route_type text check (route_type in ('route1','route2','route3')),
  markets text[] not null default '{}',
  delivery_place text not null, delivery_date date not null, urgent boolean not null default false,
  collection_type text not null default 'delivery' check (collection_type in ('delivery','collection')),
  whatsapp_received boolean not null default false, whatsapp_received_at timestamptz,
  payment_method text not null default 'cash' check (payment_method in ('cash','airtel_money','tnm_mpamba')),
  notes text, goods_cost_estimate numeric, goods_cost_actual numeric,
  base_fee numeric not null default 0, extra_fee numeric not null default 0,
  discount_percent numeric, discount_amount numeric not null default 0, total_service_fee numeric not null default 0,
  created_by text not null default 'customer', standing_order_id uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index if not exists orders_customer_idx on public.orders(customer_id);
create index if not exists orders_date_idx on public.orders(delivery_date);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  item_name text not null,
  product_id uuid references public.products(id) on delete set null,
  quantity numeric not null default 1, unit text not null default 'piece',
  market text, note text, photo_url text, actual_price numeric,
  created_at timestamptz not null default now());
create index if not exists order_items_order_idx on public.order_items(order_id);

create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  status text not null, message text,
  changed_at timestamptz not null default now(), changed_by uuid);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  order_id uuid unique references public.orders(id) on delete cascade,
  last_message_at timestamptz not null default now(),
  unread_for_customer int not null default 0, unread_for_owner int not null default 0,
  created_at timestamptz not null default now());
create unique index if not exists conversations_general_one on public.conversations(customer_id) where order_id is null;

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender text not null check (sender in ('customer','owner','system')),
  body text, photo_url text, sent_at timestamptz not null default now(), read_at timestamptz,
  hidden boolean not null default false);
create index if not exists messages_conv_idx on public.messages(conversation_id, sent_at);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(), user_id uuid not null,
  type text not null default 'info', text text not null, link text,
  read boolean not null default false, created_at timestamptz not null default now());
create index if not exists notifications_user_idx on public.notifications(user_id, created_at desc);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  method text not null check (method in ('cash','airtel_money','tnm_mpamba')),
  amount_received numeric not null, received_at timestamptz not null default now(),
  reference_note text, marked_by uuid);

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  rating int not null check (rating between 1 and 5), comment text,
  show_publicly boolean not null default false, approved boolean not null default false,
  created_at timestamptz not null default now());

create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(), display_name text not null, quote text,
  rating int check (rating between 1 and 5), image_url text,
  consent_given boolean not null default false check (consent_given = true),
  consent_date date not null default current_date, consent_method text not null,
  visible boolean not null default true, created_at timestamptz not null default now());

create table if not exists public.gallery (
  id uuid primary key default gen_random_uuid(), title text, image_url text not null, caption text,
  visible boolean not null default true, created_at timestamptz not null default now());

create table if not exists public.partners (
  id uuid primary key default gen_random_uuid(), business_name text not null unique, description text, logo_url text,
  customer_id uuid references public.customers(id) on delete set null,
  show_publicly boolean not null default false, created_at timestamptz not null default now());

create table if not exists public.standing_orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  weekday int not null check (weekday between 0 and 6), markets text[] not null default '{}',
  delivery_place text not null, discount_percent numeric, active boolean not null default true,
  items jsonb not null default '[]'::jsonb, created_at timestamptz not null default now());

create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(), trip_date date not null unique,
  route_type text check (route_type in ('route1','route2','route3')),
  planned_transport_cost numeric, actual_transport_cost numeric, fees_collected numeric, notes text,
  created_at timestamptz not null default now());

create table if not exists public.product_internal (
  product_id uuid primary key references public.products(id) on delete cascade,
  buying_price numeric, supplier_note text, margin_note text, updated_by uuid,
  updated_at timestamptz not null default now());

create table if not exists public.customer_notes (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  note text not null, created_by uuid, created_at timestamptz not null default now());

create table if not exists public.order_staff_notes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  note text not null, created_by uuid, created_at timestamptz not null default now());

create table if not exists public.privacy_requests (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  type text not null check (type in ('access','correction','deletion')), details text,
  status text not null default 'open' check (status in ('open','in_progress','done','declined')),
  response_note text, created_at timestamptz not null default now(), responded_at timestamptz);

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(), actor uuid, action text not null,
  table_name text, record_id text, details text, created_at timestamptz not null default now());

-- ---------------------------------------------------------------------
-- 2. HELPER FUNCTIONS (who is who, and the fee rules)
-- ---------------------------------------------------------------------
create or replace function public.staff_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.customers where user_id = auth.uid() and account_status = 'active' limit 1;
$$;

-- Owner: everything. Manager: everything except staff accounts and the audit log.
-- Order staff: orders, messages, customers. Catalogue staff: products and categories.
create or replace function public.can(area text) returns boolean
language sql stable security definer set search_path = public as $$
  select case public.staff_role()
    when 'owner' then true
    when 'manager' then area not in ('staff','audit')
    when 'order_staff' then area in ('orders','messages','customers')
    when 'catalogue_staff' then area in ('products','categories')
    else false end;
$$;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.staff_role() in ('owner','manager'), false);
$$;
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.staff_role() in ('owner','manager','order_staff','catalogue_staff'), false);
$$;
create or replace function public.my_customer_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.customers where user_id = auth.uid() limit 1;
$$;
create or replace function public.setting(k text) returns text
language sql stable security definer set search_path = public as $$
  select value from public.settings where key = k;
$$;
create or replace function public.fare(p_leg text) returns numeric
language sql stable security definer set search_path = public as $$
  select case coalesce(public.setting('fare_setting'), 'average')
           when 'cheap' then f.cheap when 'normal' then f.normal else (f.cheap + f.normal) / 2 end
  from public.fares f where f.leg = p_leg;
$$;
create or replace function public.fee_for_markets(p_markets text[]) returns numeric
language plpgsql stable security definer set search_path = public as $$
declare share numeric := coalesce(public.setting('customer_fee_share'), '0.5')::numeric; f numeric := 0;
begin
  if 'mitundu' = any(p_markets) then f := f + share * (public.fare('bunda_to_mitundu') + public.fare('mitundu_to_bunda')); end if;
  if 'town' = any(p_markets) then f := f + share * (public.fare('bunda_to_town') + public.fare('town_to_bunda')); end if;
  return coalesce(f, 0);
end $$;
create or replace function public.loyalty_info(p_customer uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare n int; lvl record; nxt record; ov numeric; disc numeric;
begin
  select count(*) into n from public.orders
   where customer_id = p_customer and status in ('delivered','paid')
     and created_at > now() - make_interval(days => coalesce(public.setting('loyalty_window_days'), '90')::int);
  select * into lvl from public.loyalty_levels where min_orders <= n order by min_orders desc limit 1;
  select * into nxt from public.loyalty_levels where min_orders > n order by min_orders asc limit 1;
  select loyalty_override into ov from public.customers where id = p_customer;
  disc := coalesce(ov, lvl.discount_percent, 0);
  return jsonb_build_object('completed', n, 'level', coalesce(lvl.name, 'New'), 'discount', disc,
    'next_level', nxt.name, 'orders_to_next', case when nxt.min_orders is null then null else nxt.min_orders - n end);
end $$;
create or replace function public.my_loyalty() returns jsonb
language sql stable security definer set search_path = public as $$
  select public.loyalty_info(public.my_customer_id());
$$;

-- ---------------------------------------------------------------------
-- 3. CUSTOMER TRIGGERS
-- ---------------------------------------------------------------------
create or replace function public.customers_bi() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.customer_code is null then new.customer_code := 'BX-' || lpad(nextval('public.customer_code_seq')::text, 4, '0'); end if;
  if new.email is not null then new.email := lower(trim(new.email)); end if;
  return new;
end $$;
drop trigger if exists customers_bi on public.customers;
create trigger customers_bi before insert on public.customers for each row execute function public.customers_bi();

create or replace function public.customers_bu() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.role := old.role; new.loyalty_override := old.loyalty_override; new.customer_code := old.customer_code;
    new.email := old.email; new.user_id := old.user_id; new.account_status := old.account_status;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists customers_bu on public.customers;
create trigger customers_bu before update on public.customers for each row execute function public.customers_bu();

create or replace function public.customers_ai() returns trigger
language plpgsql security definer set search_path = public as $$
begin insert into public.conversations (customer_id) values (new.id) on conflict do nothing; return new; end $$;
drop trigger if exists customers_ai on public.customers;
create trigger customers_ai after insert on public.customers for each row execute function public.customers_ai();

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare existing uuid;
begin
  select id into existing from public.customers where lower(email) = lower(new.email) and user_id is null limit 1;
  if existing is not null then
    update public.customers set user_id = new.id where id = existing;
  else
    insert into public.customers (user_id, name, email, phone, type, business_name, default_delivery_place)
    values (new.id, coalesce(nullif(new.raw_user_meta_data->>'name', ''), split_part(new.email, '@', 1)), new.email,
      new.raw_user_meta_data->>'phone',
      case when new.raw_user_meta_data->>'type' = 'business' then 'business' else 'individual' end,
      new.raw_user_meta_data->>'business_name', new.raw_user_meta_data->>'delivery_place');
  end if;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 4. ORDER TRIGGERS (the fee is always worked out here, never trusted from the browser)
-- ---------------------------------------------------------------------
create or replace function public.orders_bi() returns trigger
language plpgsql security definer set search_path = public as $$
declare staff boolean := public.can('orders'); info jsonb; disc numeric;
begin
  new.order_code := 'BX-ORD-' || lpad(nextval('public.order_code_seq')::text, 4, '0');
  if not staff then
    if coalesce((select account_status from public.customers where user_id = auth.uid()), 'disabled') <> 'active' then
      raise exception 'Your account is disabled. Please contact the business.';
    end if;
    new.customer_id := public.my_customer_id();
    new.status := 'new'; new.extra_fee := 0; new.goods_cost_actual := null; new.discount_percent := null;
    new.created_by := 'customer'; new.standing_order_id := null;
    new.whatsapp_received := false; new.whatsapp_received_at := null;
  else
    new.created_by := coalesce(new.created_by, 'staff');
  end if;
  if new.customer_id is null then raise exception 'No customer for this order'; end if;
  new.base_fee := public.fee_for_markets(new.markets);
  if new.discount_percent is null then
    info := public.loyalty_info(new.customer_id); disc := (info->>'discount')::numeric;
  else disc := new.discount_percent; end if;
  new.discount_percent := disc;
  new.discount_amount := round(new.base_fee * disc / 100);
  new.total_service_fee := greatest(0, round((new.base_fee - new.discount_amount + coalesce(new.extra_fee, 0)) / 10) * 10);
  new.route_type := case
    when 'mitundu' = any(new.markets) and 'town' = any(new.markets) then 'route3'
    when 'mitundu' = any(new.markets) then 'route1' when 'town' = any(new.markets) then 'route2' else null end;
  return new;
end $$;
drop trigger if exists orders_bi on public.orders;
create trigger orders_bi before insert on public.orders for each row execute function public.orders_bi();

create or replace function public.orders_bu() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.can('orders') then
    new.base_fee := public.fee_for_markets(new.markets);
    new.discount_percent := coalesce(new.discount_percent, 0);
    new.discount_amount := round(new.base_fee * new.discount_percent / 100);
    new.total_service_fee := greatest(0, round((new.base_fee - new.discount_amount + coalesce(new.extra_fee, 0)) / 10) * 10);
    new.route_type := case
      when 'mitundu' = any(new.markets) and 'town' = any(new.markets) then 'route3'
      when 'mitundu' = any(new.markets) then 'route1' when 'town' = any(new.markets) then 'route2' else null end;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists orders_bu on public.orders;
create trigger orders_bu before update on public.orders for each row execute function public.orders_bu();

create or replace function public.status_text(p_status text, p_code text) returns text
language sql immutable as $$
  select case p_status
    when 'new' then 'Order ' || p_code || ' has been received and is pending.'
    when 'confirmed' then 'Order ' || p_code || ' is confirmed.'
    when 'bought' then 'Order ' || p_code || ' has been bought.'
    when 'on_the_way' then 'Order ' || p_code || ' is in transit to you.'
    when 'delivered' then 'Order ' || p_code || ' has been delivered. Please rate it.'
    when 'paid' then 'Payment for order ' || p_code || ' has been recorded. Thank you.'
    when 'cancelled' then 'Order ' || p_code || ' has been cancelled.'
    else 'Order ' || p_code || ' is now ' || p_status || '.' end;
$$;

create or replace function public.orders_ai() returns trigger
language plpgsql security definer set search_path = public as $$
declare conv uuid; cust_name text;
begin
  select name into cust_name from public.customers where id = new.customer_id;
  insert into public.order_status_history (order_id, status, changed_by) values (new.id, new.status, auth.uid());
  insert into public.conversations (customer_id, order_id) values (new.customer_id, new.id) returning id into conv;
  insert into public.messages (conversation_id, sender, body) values (conv, 'system', public.status_text('new', new.order_code));
  insert into public.notifications (user_id, type, text, link)
    select user_id, 'order', 'New order ' || new.order_code || ' from ' || coalesce(cust_name, 'a customer'), '#/admin/orders/' || new.id
    from public.customers where role in ('owner','manager','order_staff') and user_id is not null;
  return new;
end $$;
drop trigger if exists orders_ai on public.orders;
create trigger orders_ai after insert on public.orders for each row execute function public.orders_ai();

create or replace function public.orders_au() returns trigger
language plpgsql security definer set search_path = public as $$
declare conv uuid; cust_user uuid; msg text;
begin
  if new.status is distinct from old.status then
    msg := nullif(current_setting('app.status_message', true), '');
    insert into public.order_status_history (order_id, status, message, changed_by) values (new.id, new.status, msg, auth.uid());
    select id into conv from public.conversations where order_id = new.id;
    if conv is not null then
      insert into public.messages (conversation_id, sender, body)
        values (conv, 'system', public.status_text(new.status, new.order_code) || coalesce(' ' || msg, ''));
    end if;
    select user_id into cust_user from public.customers where id = new.customer_id;
    if cust_user is not null then
      insert into public.notifications (user_id, type, text, link)
        values (cust_user, 'status', public.status_text(new.status, new.order_code), '#/account/orders/' || new.id);
    end if;
  end if;
  return new;
end $$;
drop trigger if exists orders_au on public.orders;
create trigger orders_au after update on public.orders for each row execute function public.orders_au();

-- ---------------------------------------------------------------------
-- 5. CHAT, FEEDBACK AND AUDIT TRIGGERS
-- ---------------------------------------------------------------------
create or replace function public.messages_ai() returns trigger
language plpgsql security definer set search_path = public as $$
declare conv record; cust_user uuid; cust_name text;
begin
  select * into conv from public.conversations where id = new.conversation_id;
  update public.conversations set last_message_at = new.sent_at,
    unread_for_owner = unread_for_owner + case when new.sender = 'customer' then 1 else 0 end,
    unread_for_customer = unread_for_customer + case when new.sender in ('owner','system') then 1 else 0 end
  where id = new.conversation_id;
  select user_id, name into cust_user, cust_name from public.customers where id = conv.customer_id;
  if new.sender = 'customer' then
    insert into public.notifications (user_id, type, text, link)
      select user_id, 'message', 'New message from ' || coalesce(cust_name, 'a customer'), '#/admin/messages?c=' || new.conversation_id
      from public.customers where role in ('owner','manager','order_staff') and user_id is not null;
  elsif new.sender = 'owner' and cust_user is not null then
    insert into public.notifications (user_id, type, text, link)
      values (cust_user, 'message', 'New message from Bweretsa Express', '#/account/messages?c=' || new.conversation_id);
  end if;
  return new;
end $$;
drop trigger if exists messages_ai on public.messages;
create trigger messages_ai after insert on public.messages for each row execute function public.messages_ai();

create or replace function public.mark_conversation_read(p_conv uuid) returns void
language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  select customer_id into cid from public.conversations where id = p_conv;
  if public.can('messages') then
    update public.messages set read_at = now() where conversation_id = p_conv and sender = 'customer' and read_at is null;
    update public.conversations set unread_for_owner = 0 where id = p_conv;
  elsif cid is not null and cid = public.my_customer_id() then
    update public.messages set read_at = now() where conversation_id = p_conv and sender in ('owner','system') and read_at is null;
    update public.conversations set unread_for_customer = 0 where id = p_conv;
  end if;
end $$;

create or replace function public.feedback_bi() returns trigger
language plpgsql security definer set search_path = public as $$
declare cname text;
begin
  if not public.is_admin() then new.approved := false; end if;
  select name into cname from public.customers where id = new.customer_id;
  insert into public.notifications (user_id, type, text, link)
    select user_id, 'rating',
      case when new.rating < 3 then 'Low rating (' || new.rating || ' stars) from ' || coalesce(cname, 'a customer')
           else 'New rating (' || new.rating || ' stars) waiting for approval' end, '#/admin/reviews'
    from public.customers where role in ('owner','manager') and user_id is not null;
  return new;
end $$;
drop trigger if exists feedback_bi on public.feedback;
create trigger feedback_bi before insert on public.feedback for each row execute function public.feedback_bi();

create or replace function public.audit_row() returns trigger
language plpgsql security definer set search_path = public as $$
declare j jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
  insert into public.audit_log (actor, action, table_name, record_id, details)
  values (auth.uid(), lower(tg_op) || '_' || tg_table_name, tg_table_name,
          coalesce(j->>'id', j->>'key', j->>'product_id', j->>'leg'),
          case when tg_table_name = 'product_internal' then 'internal price or note changed' else left(j::text, 300) end);
  return null;
end $$;
do $$
declare t text;
begin
  foreach t in array array['products','categories','product_internal','settings','fares','payments'] loop
    execute format('drop trigger if exists audit_%1$s on public.%1$s', t);
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$s for each row execute function public.audit_row()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 6. FUNCTIONS THE APP CALLS
-- ---------------------------------------------------------------------
create or replace function public.cancel_order(p_order uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.orders set status = 'cancelled'
   where id = p_order and customer_id = public.my_customer_id() and status in ('new','confirmed');
  get diagnostics n = row_count;
  return n > 0;
end $$;

create or replace function public.update_order_status(p_order uuid, p_status text, p_message text default null,
  p_internal text default null, p_received boolean default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.can('orders') then raise exception 'You are not allowed to update orders'; end if;
  perform set_config('app.status_message', coalesce(p_message, ''), true);
  update public.orders set status = p_status,
    whatsapp_received = coalesce(p_received, whatsapp_received),
    whatsapp_received_at = case when coalesce(p_received, false) and not whatsapp_received then now() else whatsapp_received_at end
  where id = p_order;
  if p_internal is not null and length(trim(p_internal)) > 0 then
    insert into public.order_staff_notes (order_id, note, created_by) values (p_order, trim(p_internal), auth.uid());
  end if;
  insert into public.audit_log (actor, action, table_name, record_id, details)
    values (auth.uid(), 'update_order_status', 'orders', p_order::text, p_status);
end $$;

create or replace function public.mark_paid(p_order uuid, p_method text, p_amount numeric, p_note text,
  p_received timestamptz default now()) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.can('orders') then raise exception 'You are not allowed to record payments'; end if;
  insert into public.payments (order_id, method, amount_received, received_at, reference_note, marked_by)
    values (p_order, p_method, p_amount, coalesce(p_received, now()), p_note, auth.uid());
  update public.orders set status = 'paid', payment_method = p_method where id = p_order;
end $$;

create or replace function public.set_staff_role(p_email text, p_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.staff_role() <> 'owner' then raise exception 'Only the owner can manage staff accounts'; end if;
  if p_role not in ('customer','owner','manager','order_staff','catalogue_staff') then raise exception 'Unknown role'; end if;
  update public.customers set role = p_role where lower(email) = lower(trim(p_email));
  if not found then raise exception 'No account with that email. The person must register first.'; end if;
  insert into public.audit_log (actor, action, table_name, record_id, details)
    values (auth.uid(), 'set_staff_role', 'customers', lower(trim(p_email)), p_role);
end $$;

create or replace function public.log_event(p_action text, p_details text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.is_staff() then insert into public.audit_log (actor, action, details) values (auth.uid(), p_action, p_details); end if;
end $$;

create or replace function public.customer_stats() returns table (
  customer_id uuid, orders_total bigint, completed bigint, completed_window bigint, last_order date)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.can('customers') then raise exception 'Not allowed'; end if;
  return query
    select c.id, count(o.id) filter (where o.status <> 'cancelled'),
           count(o.id) filter (where o.status in ('delivered','paid')),
           count(o.id) filter (where o.status in ('delivered','paid')
                and o.created_at > now() - make_interval(days => coalesce(public.setting('loyalty_window_days'),'90')::int)),
           max(o.delivery_date)
    from public.customers c left join public.orders o on o.customer_id = c.id group by c.id;
end $$;

create or replace function public.popular_items(p_from date, p_to date, p_market text default null) returns table (
  name text, orders_count bigint, total_qty numeric, main_unit text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.can('orders') then raise exception 'Not allowed'; end if;
  return query
    select max(i.item_name)::text, count(distinct o.id), coalesce(sum(i.quantity), 0),
           (array_agg(i.unit order by i.created_at desc))[1]::text
    from public.order_items i join public.orders o on o.id = i.order_id
    where o.status <> 'cancelled'
      and o.delivery_date between coalesce(p_from, date '2000-01-01') and coalesce(p_to, date '2999-12-31')
      and (p_market is null or p_market = '' or i.market = p_market)
    group by lower(trim(i.item_name))
    order by count(distinct o.id) desc, coalesce(sum(i.quantity), 0) desc;
end $$;

create or replace function public.merge_customers(p_from uuid, p_to uuid) returns void
language plpgsql security definer set search_path = public as $$
declare from_conv uuid; to_conv uuid;
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_from = p_to then raise exception 'Choose two different customers'; end if;
  update public.orders set customer_id = p_to where customer_id = p_from;
  update public.feedback set customer_id = p_to where customer_id = p_from;
  update public.standing_orders set customer_id = p_to where customer_id = p_from;
  update public.partners set customer_id = p_to where customer_id = p_from;
  update public.conversations set customer_id = p_to where customer_id = p_from and order_id is not null;
  select id into from_conv from public.conversations where customer_id = p_from and order_id is null;
  select id into to_conv from public.conversations where customer_id = p_to and order_id is null;
  if from_conv is not null and to_conv is not null then
    update public.messages set conversation_id = to_conv where conversation_id = from_conv;
    delete from public.conversations where id = from_conv;
  end if;
  delete from public.customers where id = p_from;
  insert into public.audit_log (actor, action, table_name, record_id, details)
    values (auth.uid(), 'merge_customers', 'customers', p_to::text, 'Merged ' || p_from::text);
end $$;

create or replace function public.generate_standing_orders(p_date date) returns int
language plpgsql security definer set search_path = public as $$
declare s record; oid uuid; made int := 0;
begin
  if not public.can('orders') then raise exception 'Not allowed'; end if;
  for s in select * from public.standing_orders where active and weekday = extract(dow from p_date)::int loop
    if not exists (select 1 from public.orders where standing_order_id = s.id and delivery_date = p_date) then
      insert into public.orders (customer_id, markets, delivery_place, delivery_date, payment_method, created_by, standing_order_id, discount_percent, notes)
        values (s.customer_id, s.markets, s.delivery_place, p_date, 'cash', 'standing', s.id, s.discount_percent, 'Standing order')
        returning id into oid;
      insert into public.order_items (order_id, item_name, quantity, unit, market)
        select oid, e->>'item_name', coalesce((e->>'quantity')::numeric, 1), coalesce(e->>'unit', 'piece'), e->>'market'
        from jsonb_array_elements(s.items) e;
      made := made + 1;
    end if;
  end loop;
  return made;
end $$;

revoke execute on function public.loyalty_info(uuid) from public, anon, authenticated;
revoke execute on function public.update_order_status(uuid, text, text, text, boolean) from public, anon;
revoke execute on function public.set_staff_role(text, text) from public, anon;
revoke execute on function public.log_event(text, text) from public, anon;
revoke execute on function public.customer_stats() from public, anon;
revoke execute on function public.popular_items(date, date, text) from public, anon;
revoke execute on function public.merge_customers(uuid, uuid) from public, anon;
revoke execute on function public.generate_standing_orders(date) from public, anon;
revoke execute on function public.mark_paid(uuid, text, numeric, text, timestamptz) from public, anon;
revoke execute on function public.cancel_order(uuid) from public, anon;
revoke execute on function public.my_loyalty() from public, anon;
revoke execute on function public.mark_conversation_read(uuid) from public, anon;

-- ---------------------------------------------------------------------
-- 7. PUBLIC VIEWS (first names only, approved ratings only)
-- ---------------------------------------------------------------------
create or replace view public.public_reviews as
  select f.id, split_part(c.name, ' ', 1) as first_name, f.rating, f.comment, f.created_at
  from public.feedback f join public.customers c on c.id = f.customer_id
  where f.approved and f.show_publicly;
create or replace view public.public_rating as
  select coalesce(round(avg(rating)::numeric, 1), 0) as average, count(*)::int as total
  from public.feedback where approved;

-- ---------------------------------------------------------------------
-- 8. ROW LEVEL SECURITY (who may see and change what)
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['settings','markets','fares','loyalty_levels','items_catalog','categories','products','product_internal',
    'customers','orders','order_items','order_status_history','conversations','messages','notifications','payments','feedback',
    'testimonials','gallery','partners','standing_orders','trips','audit_log','customer_notes','order_staff_notes','privacy_requests'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

do $$
declare t text;
begin
  foreach t in array array['settings','markets','fares','loyalty_levels','items_catalog'] loop
    execute format('drop policy if exists "read_%1$s" on public.%1$s', t);
    execute format('create policy "read_%1$s" on public.%1$s for select using (true)', t);
    execute format('drop policy if exists "admin_write_%1$s" on public.%1$s', t);
    execute format('create policy "admin_write_%1$s" on public.%1$s for all using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

drop policy if exists "cat_read" on public.categories;
create policy "cat_read" on public.categories for select using (active or public.can('categories'));
drop policy if exists "cat_write" on public.categories;
create policy "cat_write" on public.categories for all using (public.can('categories')) with check (public.can('categories'));
drop policy if exists "prod_read" on public.products;
create policy "prod_read" on public.products for select using (active or public.can('products'));
drop policy if exists "prod_write" on public.products;
create policy "prod_write" on public.products for all using (public.can('products')) with check (public.can('products'));
-- internal buying prices and supplier notes: owner and manager only, never customers
drop policy if exists "internal_all" on public.product_internal;
create policy "internal_all" on public.product_internal for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "customers_select" on public.customers;
create policy "customers_select" on public.customers for select using (user_id = auth.uid() or public.can('customers'));
drop policy if exists "customers_update" on public.customers;
create policy "customers_update" on public.customers for update using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
drop policy if exists "customers_insert" on public.customers;
create policy "customers_insert" on public.customers for insert with check (public.is_admin());
drop policy if exists "customers_delete" on public.customers;
create policy "customers_delete" on public.customers for delete using (public.is_admin());
drop policy if exists "cnotes_all" on public.customer_notes;
create policy "cnotes_all" on public.customer_notes for all using (public.can('customers')) with check (public.can('customers'));

drop policy if exists "orders_select" on public.orders;
create policy "orders_select" on public.orders for select using (customer_id = public.my_customer_id() or public.can('orders'));
drop policy if exists "orders_insert" on public.orders;
create policy "orders_insert" on public.orders for insert with check (auth.uid() is not null and (customer_id = public.my_customer_id() or public.can('orders') or customer_id is null));
drop policy if exists "orders_update" on public.orders;
create policy "orders_update" on public.orders for update using (public.can('orders')) with check (public.can('orders'));
drop policy if exists "orders_delete" on public.orders;
create policy "orders_delete" on public.orders for delete using (public.is_admin());

drop policy if exists "items_select" on public.order_items;
create policy "items_select" on public.order_items for select using (
  exists (select 1 from public.orders o where o.id = order_id and (o.customer_id = public.my_customer_id() or public.can('orders'))));
drop policy if exists "items_insert" on public.order_items;
create policy "items_insert" on public.order_items for insert with check (
  exists (select 1 from public.orders o where o.id = order_id and ((o.customer_id = public.my_customer_id() and o.status = 'new') or public.can('orders'))));
drop policy if exists "items_update" on public.order_items;
create policy "items_update" on public.order_items for update using (public.can('orders')) with check (public.can('orders'));
drop policy if exists "items_delete" on public.order_items;
create policy "items_delete" on public.order_items for delete using (public.can('orders'));

drop policy if exists "history_select" on public.order_status_history;
create policy "history_select" on public.order_status_history for select using (
  exists (select 1 from public.orders o where o.id = order_id and (o.customer_id = public.my_customer_id() or public.can('orders'))));
drop policy if exists "osn_all" on public.order_staff_notes;
create policy "osn_all" on public.order_staff_notes for all using (public.can('orders')) with check (public.can('orders'));

drop policy if exists "conv_select" on public.conversations;
create policy "conv_select" on public.conversations for select using (customer_id = public.my_customer_id() or public.can('messages'));
drop policy if exists "msg_select" on public.messages;
create policy "msg_select" on public.messages for select using (
  exists (select 1 from public.conversations c where c.id = conversation_id
          and (public.can('messages') or (c.customer_id = public.my_customer_id() and not hidden))));
drop policy if exists "msg_insert" on public.messages;
create policy "msg_insert" on public.messages for insert with check (
  (sender = 'owner' and public.can('messages'))
  or (sender = 'customer' and exists (select 1 from public.conversations c where c.id = conversation_id and c.customer_id = public.my_customer_id())));
drop policy if exists "msg_update" on public.messages;
create policy "msg_update" on public.messages for update using (public.can('messages')) with check (public.can('messages'));

drop policy if exists "notif_select" on public.notifications;
create policy "notif_select" on public.notifications for select using (user_id = auth.uid());
drop policy if exists "notif_update" on public.notifications;
create policy "notif_update" on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "notif_delete" on public.notifications;
create policy "notif_delete" on public.notifications for delete using (user_id = auth.uid());

drop policy if exists "pay_select" on public.payments;
create policy "pay_select" on public.payments for select using (
  exists (select 1 from public.orders o where o.id = order_id and (o.customer_id = public.my_customer_id() or public.can('orders'))));
drop policy if exists "pay_write" on public.payments;
create policy "pay_write" on public.payments for all using (public.can('orders')) with check (public.can('orders'));

drop policy if exists "fb_select" on public.feedback;
create policy "fb_select" on public.feedback for select using (customer_id = public.my_customer_id() or public.can('orders'));
drop policy if exists "fb_insert" on public.feedback;
create policy "fb_insert" on public.feedback for insert with check (
  customer_id = public.my_customer_id()
  and exists (select 1 from public.orders o where o.id = order_id and o.customer_id = public.my_customer_id() and o.status in ('delivered','paid')));
drop policy if exists "fb_update" on public.feedback;
create policy "fb_update" on public.feedback for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "fb_delete" on public.feedback;
create policy "fb_delete" on public.feedback for delete using (public.is_admin());

do $$
declare t text; col text;
begin
  for t, col in select * from (values ('testimonials','visible'),('gallery','visible'),('partners','show_publicly')) v loop
    execute format('drop policy if exists "public_read_%1$s" on public.%1$s', t);
    execute format('create policy "public_read_%1$s" on public.%1$s for select using (%2$I or public.is_admin())', t, col);
    execute format('drop policy if exists "admin_write_%1$s" on public.%1$s', t);
    execute format('create policy "admin_write_%1$s" on public.%1$s for all using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

drop policy if exists "standing_all" on public.standing_orders;
create policy "standing_all" on public.standing_orders for all using (public.can('orders')) with check (public.can('orders'));
drop policy if exists "trips_all" on public.trips;
create policy "trips_all" on public.trips for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "audit_read" on public.audit_log;
create policy "audit_read" on public.audit_log for select using (public.can('audit'));

drop policy if exists "priv_select" on public.privacy_requests;
create policy "priv_select" on public.privacy_requests for select using (customer_id = public.my_customer_id() or public.is_admin());
drop policy if exists "priv_insert" on public.privacy_requests;
create policy "priv_insert" on public.privacy_requests for insert with check (customer_id = public.my_customer_id());
drop policy if exists "priv_update" on public.privacy_requests;
create policy "priv_update" on public.privacy_requests for update using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- 9. PERMISSIONS
-- ---------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on public.settings, public.markets, public.fares, public.loyalty_levels, public.items_catalog,
                public.categories, public.products, public.testimonials, public.gallery, public.partners,
                public.public_reviews, public.public_rating to anon, authenticated;
grant all on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.is_admin(), public.is_staff(), public.can(text), public.staff_role(), public.my_customer_id(), public.setting(text) to anon, authenticated;
grant execute on function public.my_loyalty(), public.cancel_order(uuid), public.mark_conversation_read(uuid),
      public.update_order_status(uuid, text, text, text, boolean), public.set_staff_role(text, text), public.log_event(text, text),
      public.mark_paid(uuid, text, numeric, text, timestamptz), public.customer_stats(),
      public.popular_items(date, date, text), public.merge_customers(uuid, uuid), public.generate_standing_orders(date) to authenticated;

-- ---------------------------------------------------------------------
-- 10. REALTIME (live chat and notifications)
-- ---------------------------------------------------------------------
do $$
begin
  begin alter publication supabase_realtime add table public.messages; exception when others then null; end;
  begin alter publication supabase_realtime add table public.notifications; exception when others then null; end;
  begin alter publication supabase_realtime add table public.orders; exception when others then null; end;
end $$;

-- ---------------------------------------------------------------------
-- 11. FILE STORAGE
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('public-media', 'public-media', true) on conflict (id) do update set public = true;
insert into storage.buckets (id, name, public) values ('chat-photos', 'chat-photos', false) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('order-photos', 'order-photos', false) on conflict (id) do nothing;

drop policy if exists "pm_read" on storage.objects;
create policy "pm_read" on storage.objects for select using (bucket_id = 'public-media');
drop policy if exists "pm_write" on storage.objects;
create policy "pm_write" on storage.objects for insert with check (bucket_id = 'public-media' and (public.is_admin() or public.can('products')));
drop policy if exists "pm_update" on storage.objects;
create policy "pm_update" on storage.objects for update using (bucket_id = 'public-media' and (public.is_admin() or public.can('products')));
drop policy if exists "pm_delete" on storage.objects;
create policy "pm_delete" on storage.objects for delete using (bucket_id = 'public-media' and (public.is_admin() or public.can('products')));

drop policy if exists "chat_read" on storage.objects;
create policy "chat_read" on storage.objects for select using (
  bucket_id = 'chat-photos' and (public.can('messages') or exists (
    select 1 from public.conversations c where c.id::text = (storage.foldername(name))[1] and c.customer_id = public.my_customer_id())));
drop policy if exists "chat_write" on storage.objects;
create policy "chat_write" on storage.objects for insert with check (
  bucket_id = 'chat-photos' and (public.can('messages') or exists (
    select 1 from public.conversations c where c.id::text = (storage.foldername(name))[1] and c.customer_id = public.my_customer_id())));
drop policy if exists "chat_delete" on storage.objects;
create policy "chat_delete" on storage.objects for delete using (bucket_id = 'chat-photos' and public.can('messages'));

drop policy if exists "op_read" on storage.objects;
create policy "op_read" on storage.objects for select using (
  bucket_id = 'order-photos' and (public.can('orders') or (storage.foldername(name))[1] = public.my_customer_id()::text));
drop policy if exists "op_write" on storage.objects;
create policy "op_write" on storage.objects for insert with check (
  bucket_id = 'order-photos' and (public.can('orders') or (storage.foldername(name))[1] = public.my_customer_id()::text));
drop policy if exists "op_delete" on storage.objects;
create policy "op_delete" on storage.objects for delete using (bucket_id = 'order-photos' and public.can('orders'));

-- ---------------------------------------------------------------------
-- 12. STARTING DATA
-- ---------------------------------------------------------------------
insert into public.settings (key, value) values
  ('fare_setting', 'average'), ('customer_fee_share', '0.5'), ('flyer_cost', '40'),
  ('flyers_total_budget', '5000'), ('bags_total_budget', '5000'), ('working_days_total', '21'),
  ('loyalty_window_days', '90'), ('contact_email', ''), ('contact_phone', '0897470024'),
  ('whatsapp_order_number', '0988609202'), ('whatsapp_handoff', 'on'), ('collection_enabled', 'off'),
  ('show_fee_estimate', 'on'), ('site_url', ''),
  ('service_notes', 'Orders are bought at the market and delivered in and around Bunda. Prices are confirmed by the owner before buying.'),
  ('payment_instructions', 'Pay the owner directly, outside the app: cash on delivery, Airtel Money or TNM Mpamba. The app never takes your money.'),
  ('banner_text', ''),
  ('quick_replies', 'Order received, thank you.||I am going to the market now.||Your order is on the way.||Please confirm the delivery place.||Delivered. Please rate your order.'),
  ('intro_video_source', 'none'), ('intro_video_url', ''), ('intro_video_file_url', ''),
  ('intro_video_title', 'Watch: how Bweretsa Express works'),
  ('intro_video_description', 'A short video about the app, the website and the business.'),
  ('intro_video_poster_url', ''), ('intro_video_transcript', '')
on conflict (key) do nothing;

insert into public.markets (key, name, route_group, sort) values
  ('mitundu', 'Mitundu Market', 'mitundu', 1), ('town', 'Lilongwe Town', 'town', 2),
  ('waka_waka', 'Waka Waka Market (pick-up on the way to Town)', 'pickup', 3), ('other', 'Other place', 'other', 4)
on conflict (key) do nothing;

insert into public.fares (leg, label, cheap, normal) values
  ('bunda_to_mitundu', 'Bunda to Mitundu', 3000, 4000), ('mitundu_to_bunda', 'Mitundu to Bunda', 3000, 4000),
  ('bunda_to_town', 'Bunda to Town', 5000, 6000), ('town_to_bunda', 'Town to Bunda', 5000, 6000),
  ('town_to_mitundu', 'Town to Mitundu (through Bunda)', 5000, 6000)
on conflict (leg) do nothing;

insert into public.loyalty_levels (name, min_orders, discount_percent) values
  ('New', 0, 0), ('Regular', 3, 5), ('Loyal', 6, 10), ('Gold', 10, 15)
on conflict (min_orders) do nothing;

insert into public.items_catalog (name, default_unit, default_market) values
  ('Irish potatoes', 'kg', 'mitundu'), ('Onions', 'kg', 'mitundu'), ('Tomatoes', 'kg', 'mitundu'),
  ('Green peppers', 'kg', 'mitundu'), ('Cooking oil', 'litre', 'town'), ('Flour', 'kg', 'mitundu'),
  ('Sugar', 'kg', 'town'), ('Salt', 'packet', 'town'), ('Rice', 'kg', 'town'), ('Maize flour', 'bag', 'mitundu'),
  ('Beans', 'kg', 'mitundu'), ('Fish', 'kg', 'town'), ('Honey', 'bottle', 'town'), ('Eggs', 'piece', 'mitundu'),
  ('Cabbage', 'piece', 'mitundu'), ('Bananas', 'bunch', 'mitundu')
on conflict (name) do nothing;

insert into public.categories (name, sort) values
  ('Food items', 1), ('Agricultural products', 2), ('Household goods', 3), ('Electrical equipment', 4)
on conflict (name) do nothing;

insert into public.products (category_id, name, description, unit, market, sort)
select c.id, p.name, p.description, p.unit, p.market, p.sort from (values
  ('Agricultural products', 'Irish potatoes', 'Fresh Irish potatoes from Mitundu Market.', 'kg', 'mitundu', 1),
  ('Food items', 'Soya pieces (thumba)', 'Soya pieces, a cheap source of protein.', 'packet', 'mitundu', 2),
  ('Food items', 'Cooking oil (mafuta)', 'Cooking oil bought in Town.', 'litre', 'town', 3),
  ('Food items', 'Bonya (small dried fish)', 'Small dried fish.', 'kg', 'mitundu', 4),
  ('Electrical equipment', 'Electrical equipment (ask first)', 'Tell us what you need in the order note and we will confirm.', 'piece', 'town', 5)
) as p(cat, name, description, unit, market, sort)
join public.categories c on c.name = p.cat
where not exists (select 1 from public.products x where x.name = p.name);

insert into public.partners (business_name, description, show_publicly) values
  ('Honnies Honey', 'Sells honey. Bweretsa Express delivers their honey to customers in Town.', false),
  ('Golden Crust Donuts', 'A bakery that makes donuts. Bweretsa Express supplies their baking ingredients from the market.', false),
  ('Chef Manz', 'Sells boiled Irish potatoes cooked with onions and tomatoes. Bweretsa Express is the regular supplier of ingredients from Mitundu Market.', false),
  ('Violet Bites Enterprise', 'Sells Irish potatoes. Bweretsa Express collects the potatoes at Waka Waka Market and brings them to Bunda.', false),
  ('FEMAC Fish Business', 'Sells fish. Bweretsa Express orders and collects their fish in Town and Mitundu.', false)
on conflict (business_name) do nothing;

-- =====================================================================
-- AFTER YOU REGISTER ON THE WEBSITE, make yourself the owner:
--   update public.customers set role = 'owner' where email = 'YOUR-EMAIL-HERE';
-- =====================================================================

-- TokenTrim Day 5: Public reports, lead capture, and per-recipient email spam guard
-- All tables enable RLS with no public/anon policies (server-side service_role only).

create table if not exists public.reports (
  id text primary key,
  workload_lines jsonb not null,
  pricing_as_of date not null,
  created_at timestamptz not null default now()
);

alter table public.reports enable row level security;

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  report_id text not null references public.reports(id) on delete cascade,
  email text not null,
  company_name text,
  role text,
  monthly_spend_band text,
  intent text not null check (intent in ('meterline_call', 'price_drop_alert', 'save_report')),
  created_at timestamptz not null default now()
);

alter table public.leads enable row level security;

create table if not exists public.email_sends (
  email_hash text not null,
  send_date date not null,
  send_count integer not null default 0 check (send_count >= 0),
  primary key (email_hash, send_date)
);

alter table public.email_sends enable row level security;

create or replace function public.check_and_increment_email_send(
  p_email_hash text,
  p_send_date date,
  p_max_sends integer
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_updated integer;
begin
  if p_max_sends <= 0 then
    return false;
  end if;

  insert into public.email_sends (email_hash, send_date, send_count)
  values (p_email_hash, p_send_date, 0)
  on conflict (email_hash, send_date) do nothing;

  update public.email_sends
  set send_count = send_count + 1
  where email_hash = p_email_hash
    and send_date = p_send_date
    and send_count < p_max_sends;

  get diagnostics v_updated = row_count;
  return v_updated > 0;
end;
$$;

revoke all on function public.check_and_increment_email_send(text, date, integer) from public, anon, authenticated;
grant execute on function public.check_and_increment_email_send(text, date, integer) to service_role;

-- TokenTrim Day 4: Atomic daily LLM spend cap with Row-Level Security
create table if not exists public.daily_llm_spend (
  spend_date date primary key,
  reserved_micro_usd bigint not null default 0 check (reserved_micro_usd >= 0),
  updated_at timestamptz not null default now()
);

-- Enable RLS with no public/anon policies: only service_role (server-side) can access.
alter table public.daily_llm_spend enable row level security;

-- Atomically reserve worst-case spend BEFORE calling the LLM.
-- Serialized by PostgreSQL row lock on spend_date so parallel requests cannot exceed p_cap_micro_usd.
create or replace function public.reserve_daily_llm_spend(
  p_spend_date date,
  p_reserve_micro_usd bigint,
  p_cap_micro_usd bigint
)
returns table (allowed boolean, total_reserved_micro_usd bigint)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_new_total bigint;
begin
  if p_reserve_micro_usd <= 0 or p_cap_micro_usd <= 0 then
    return query select false, 0::bigint;
    return;
  end if;

  insert into public.daily_llm_spend (spend_date, reserved_micro_usd, updated_at)
  values (p_spend_date, 0, now())
  on conflict (spend_date) do nothing;

  update public.daily_llm_spend
  set
    reserved_micro_usd = reserved_micro_usd + p_reserve_micro_usd,
    updated_at = now()
  where spend_date = p_spend_date
    and reserved_micro_usd + p_reserve_micro_usd <= p_cap_micro_usd
  returning reserved_micro_usd into v_new_total;

  if found then
    return query select true, v_new_total;
  else
    select reserved_micro_usd into v_new_total
    from public.daily_llm_spend
    where spend_date = p_spend_date;
    return query select false, coalesce(v_new_total, 0::bigint);
  end if;
end;
$$;

revoke all on function public.reserve_daily_llm_spend(date, bigint, bigint) from public;
grant execute on function public.reserve_daily_llm_spend(date, bigint, bigint) to service_role;

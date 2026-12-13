-- Fix Day 4: Atomic Supabase rate limiter (hashed IPs only) + strict RPC execute permissions

-- 1. Lock down execute permissions on Day 4 spend-cap RPC
revoke all on function public.reserve_daily_llm_spend(date, bigint, bigint) from public, anon, authenticated;
grant execute on function public.reserve_daily_llm_spend(date, bigint, bigint) to service_role;

-- Also harden search_path on reserve_daily_llm_spend to include pg_temp
alter function public.reserve_daily_llm_spend(date, bigint, bigint) set search_path = public, pg_temp;

-- 2. Distributed rate-limit table (hashed IPs only; no raw IP addresses stored)
create table if not exists public.rate_limits (
  bucket_key text primary key,
  window_start timestamptz not null default now(),
  request_count integer not null default 0 check (request_count >= 0)
);

alter table public.rate_limits enable row level security;

create or replace function public.check_and_increment_rate_limit(
  p_bucket_key text,
  p_window_seconds integer,
  p_max_requests integer
)
returns table (allowed boolean, retry_after_seconds integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_now timestamptz := now();
  v_window_start timestamptz;
  v_count integer;
  v_retry integer;
begin
  if p_window_seconds <= 0 or p_max_requests <= 0 then
    return query select false, 60;
    return;
  end if;

  insert into public.rate_limits (bucket_key, window_start, request_count)
  values (p_bucket_key, v_now, 0)
  on conflict (bucket_key) do nothing;

  select rl.window_start, rl.request_count
  into v_window_start, v_count
  from public.rate_limits rl
  where rl.bucket_key = p_bucket_key
  for update;

  if v_now - v_window_start >= make_interval(secs => p_window_seconds) then
    update public.rate_limits
    set window_start = v_now, request_count = 1
    where bucket_key = p_bucket_key;
    return query select true, 0;
  elsif v_count < p_max_requests then
    update public.rate_limits
    set request_count = request_count + 1
    where bucket_key = p_bucket_key;
    return query select true, 0;
  else
    v_retry := greatest(
      1,
      ceil(extract(epoch from ((v_window_start + make_interval(secs => p_window_seconds)) - v_now)))::integer
    );
    return query select false, v_retry;
  end if;
end;
$$;

revoke all on function public.check_and_increment_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_and_increment_rate_limit(text, integer, integer) to service_role;

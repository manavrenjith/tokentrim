-- Explicit privilege hardening: ensure anon and authenticated cannot execute spend/rate-limit RPCs
revoke execute on function public.reserve_daily_llm_spend(date, bigint, bigint) from public, anon, authenticated;
grant execute on function public.reserve_daily_llm_spend(date, bigint, bigint) to service_role;

revoke execute on function public.check_and_increment_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_and_increment_rate_limit(text, integer, integer) to service_role;

revoke execute on function public.check_and_increment_email_send(text, date, integer) from public, anon, authenticated;
grant execute on function public.check_and_increment_email_send(text, date, integer) to service_role;

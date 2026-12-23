-- How many checked questions the bank holds for each topic and level. Server only.
create view public.bank_stock with (security_invoker = true) as
select subject, topic, difficulty, count(*)::int as stock
from public.question_bank
where verified
group by subject, topic, difficulty;
revoke all on public.bank_stock from anon, authenticated;

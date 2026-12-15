-- 공연 직전 응원(떨려요·기대돼요·사랑해요) 누적 횟수.
-- Supabase 대시보드 → SQL Editor에 한 번 붙여 넣고 실행하면 된다. 다시 실행해도 안전하다.
-- 실시간으로 다른 사람의 반응이 보이는 건 Realtime Broadcast라 이 테이블 없이도 동작하고,
-- 이 테이블은 페이지를 새로 열었을 때 그동안 쌓인 숫자를 보여 주는 데 쓴다.

create table if not exists public.cheer_counts (
  perf_key text not null,
  emoji text not null check (emoji in ('nervous', 'excited', 'love')),
  count bigint not null default 0,
  primary key (perf_key, emoji)
);

alter table public.cheer_counts enable row level security;

drop policy if exists "cheer_counts readable by anyone" on public.cheer_counts;
create policy "cheer_counts readable by anyone" on public.cheer_counts for select using (true);

-- 직접 쓰기는 막고, 한 번에 최대 50회까지만 더하는 함수로만 올린다.
create or replace function public.add_cheers(p_key text, p_emoji text, p_n int)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.cheer_counts (perf_key, emoji, count)
  values (p_key, p_emoji, least(greatest(p_n, 1), 50))
  on conflict (perf_key, emoji) do update set count = public.cheer_counts.count + excluded.count;
$$;

revoke all on function public.add_cheers(text, text, int) from public;
grant execute on function public.add_cheers(text, text, int) to anon, authenticated;

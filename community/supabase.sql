-- China TTS Visual Novel Benchmark: anonymous community voting backend
-- Safe to run more than once in the Supabase SQL Editor.

create table if not exists public.community_ballots (
  voter_id uuid not null,
  scene_id text not null,
  first_provider text not null,
  second_provider text not null,
  third_provider text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (voter_id, scene_id),
  constraint community_ballots_distinct_ranks check (
    first_provider <> second_provider
    and first_provider <> third_provider
    and second_provider <> third_provider
  )
);

alter table public.community_ballots enable row level security;
revoke all on table public.community_ballots from anon, authenticated;

drop function if exists public.submit_community_ballot(uuid, text, text, text, text);
create function public.submit_community_ballot(
  p_voter_id uuid,
  p_scene_id text,
  p_first_provider text,
  p_second_provider text,
  p_third_provider text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  valid_scenes constant text[] := array[
    'restrained-confession', 'controlled-threat', 'grief-break',
    'protective-promise', 'playful-rival', 'noir-narration'
  ];
  valid_providers constant text[] := array[
    'minimax', 'doubao', 'mimo', 'stepaudio',
    'qwen3', 'tencent', 'baidu', 'iflytek'
  ];
begin
  if p_voter_id is null then
    raise exception 'voter id is required';
  end if;
  if not (p_scene_id = any(valid_scenes)) then
    raise exception 'invalid scene';
  end if;
  if not (p_first_provider = any(valid_providers))
    or not (p_second_provider = any(valid_providers))
    or not (p_third_provider = any(valid_providers)) then
    raise exception 'invalid provider';
  end if;
  if p_first_provider = p_second_provider
    or p_first_provider = p_third_provider
    or p_second_provider = p_third_provider then
    raise exception 'ranked providers must be distinct';
  end if;

  insert into public.community_ballots (
    voter_id, scene_id, first_provider, second_provider, third_provider
  ) values (
    p_voter_id, p_scene_id, p_first_provider, p_second_provider, p_third_provider
  )
  on conflict (voter_id, scene_id) do update set
    first_provider = excluded.first_provider,
    second_provider = excluded.second_provider,
    third_provider = excluded.third_provider,
    updated_at = now();
end;
$$;

drop function if exists public.get_community_vote_summary();
create function public.get_community_vote_summary()
returns table (
  provider_id text,
  first_votes bigint,
  second_votes bigint,
  third_votes bigint,
  score bigint,
  ballot_count bigint,
  voter_count bigint,
  completed_voter_count bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with provider_list(provider_id) as (
    values ('minimax'), ('doubao'), ('mimo'), ('stepaudio'),
           ('qwen3'), ('tencent'), ('baidu'), ('iflytek')
  ),
  totals as (
    select count(*)::bigint as ballot_count,
           count(distinct voter_id)::bigint as voter_count
    from public.community_ballots
  ),
  completed as (
    select count(*)::bigint as completed_voter_count
    from (
      select voter_id
      from public.community_ballots
      group by voter_id
      having count(*) = 6
    ) finished
  )
  select
    p.provider_id,
    count(*) filter (where b.first_provider = p.provider_id)::bigint as first_votes,
    count(*) filter (where b.second_provider = p.provider_id)::bigint as second_votes,
    count(*) filter (where b.third_provider = p.provider_id)::bigint as third_votes,
    coalesce(sum(
      case
        when b.first_provider = p.provider_id then 3
        when b.second_provider = p.provider_id then 2
        when b.third_provider = p.provider_id then 1
        else 0
      end
    ), 0)::bigint as score,
    t.ballot_count,
    t.voter_count,
    c.completed_voter_count
  from provider_list p
  cross join totals t
  cross join completed c
  left join public.community_ballots b
    on b.first_provider = p.provider_id
    or b.second_provider = p.provider_id
    or b.third_provider = p.provider_id
  group by p.provider_id, t.ballot_count, t.voter_count, c.completed_voter_count
  order by score desc, first_votes desc, p.provider_id;
$$;

drop function if exists public.get_community_scene_summary();
create function public.get_community_scene_summary()
returns table (
  scene_id text,
  provider_id text,
  first_votes bigint,
  second_votes bigint,
  third_votes bigint,
  score bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with scene_list(scene_id) as (
    values ('restrained-confession'), ('controlled-threat'), ('grief-break'),
           ('protective-promise'), ('playful-rival'), ('noir-narration')
  ),
  provider_list(provider_id) as (
    values ('minimax'), ('doubao'), ('mimo'), ('stepaudio'),
           ('qwen3'), ('tencent'), ('baidu'), ('iflytek')
  )
  select
    s.scene_id,
    p.provider_id,
    count(*) filter (where b.first_provider = p.provider_id)::bigint as first_votes,
    count(*) filter (where b.second_provider = p.provider_id)::bigint as second_votes,
    count(*) filter (where b.third_provider = p.provider_id)::bigint as third_votes,
    coalesce(sum(
      case
        when b.first_provider = p.provider_id then 3
        when b.second_provider = p.provider_id then 2
        when b.third_provider = p.provider_id then 1
        else 0
      end
    ), 0)::bigint as score
  from scene_list s
  cross join provider_list p
  left join public.community_ballots b
    on b.scene_id = s.scene_id
    and (
      b.first_provider = p.provider_id
      or b.second_provider = p.provider_id
      or b.third_provider = p.provider_id
    )
  group by s.scene_id, p.provider_id
  order by s.scene_id, score desc, first_votes desc, p.provider_id;
$$;

revoke execute on function public.submit_community_ballot(uuid, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.get_community_vote_summary() from public, anon, authenticated;
revoke execute on function public.get_community_scene_summary() from public, anon, authenticated;
grant execute on function public.submit_community_ballot(uuid, text, text, text, text) to anon, authenticated;
grant execute on function public.get_community_vote_summary() to anon, authenticated;
grant execute on function public.get_community_scene_summary() to anon, authenticated;

-- Community Top 3 Finalists: a separate 16-scene ballot, isolated from round one.
create table if not exists public.finalist_ballots (
  voter_id uuid not null,
  scene_id text not null,
  first_provider text not null,
  second_provider text not null,
  third_provider text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (voter_id, scene_id),
  constraint finalist_ballots_distinct_ranks check (
    first_provider <> second_provider
    and first_provider <> third_provider
    and second_provider <> third_provider
  )
);

alter table public.finalist_ballots enable row level security;
revoke all on table public.finalist_ballots from anon, authenticated;

drop function if exists public.submit_finalist_ballot(uuid, text, text, text, text);
create function public.submit_finalist_ballot(
  p_voter_id uuid,
  p_scene_id text,
  p_first_provider text,
  p_second_provider text,
  p_third_provider text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  valid_scenes constant text[] := array[
    'victory-reunion', 'failed-apology', 'hidden-panic', 'forbidden-secret',
    'cold-fury', 'rival-sarcasm', 'suppressed-sob', 'numb-farewell',
    'battlefield-command', 'wounded-protector', 'comic-coverup', 'dangerous-flirt',
    'unreliable-witness', 'noir-interrogation', 'hope-after-despair', 'smiling-villain'
  ];
  valid_providers constant text[] := array['mimo', 'doubao', 'stepaudio'];
begin
  if p_voter_id is null then raise exception 'voter id is required'; end if;
  if not (p_scene_id = any(valid_scenes)) then raise exception 'invalid finalist scene'; end if;
  if not (p_first_provider = any(valid_providers))
    or not (p_second_provider = any(valid_providers))
    or not (p_third_provider = any(valid_providers)) then
    raise exception 'invalid finalist provider';
  end if;
  if p_first_provider = p_second_provider
    or p_first_provider = p_third_provider
    or p_second_provider = p_third_provider then
    raise exception 'ranked providers must be distinct';
  end if;

  insert into public.finalist_ballots (
    voter_id, scene_id, first_provider, second_provider, third_provider
  ) values (
    p_voter_id, p_scene_id, p_first_provider, p_second_provider, p_third_provider
  )
  on conflict (voter_id, scene_id) do update set
    first_provider = excluded.first_provider,
    second_provider = excluded.second_provider,
    third_provider = excluded.third_provider,
    updated_at = now();
end;
$$;

drop function if exists public.get_finalist_vote_summary();
create function public.get_finalist_vote_summary()
returns table (
  provider_id text,
  first_votes bigint,
  second_votes bigint,
  third_votes bigint,
  score bigint,
  ballot_count bigint,
  voter_count bigint,
  completed_voter_count bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with provider_list(provider_id) as (
    values ('mimo'), ('doubao'), ('stepaudio')
  ),
  totals as (
    select count(*)::bigint as ballot_count,
           count(distinct voter_id)::bigint as voter_count
    from public.finalist_ballots
  ),
  completed as (
    select count(*)::bigint as completed_voter_count
    from (
      select voter_id
      from public.finalist_ballots
      group by voter_id
      having count(*) = 16
    ) finished
  )
  select
    p.provider_id,
    count(*) filter (where b.first_provider = p.provider_id)::bigint as first_votes,
    count(*) filter (where b.second_provider = p.provider_id)::bigint as second_votes,
    count(*) filter (where b.third_provider = p.provider_id)::bigint as third_votes,
    coalesce(sum(case
      when b.first_provider = p.provider_id then 3
      when b.second_provider = p.provider_id then 2
      when b.third_provider = p.provider_id then 1
      else 0 end), 0)::bigint as score,
    t.ballot_count,
    t.voter_count,
    c.completed_voter_count
  from provider_list p
  cross join totals t
  cross join completed c
  left join public.finalist_ballots b
    on b.first_provider = p.provider_id
    or b.second_provider = p.provider_id
    or b.third_provider = p.provider_id
  group by p.provider_id, t.ballot_count, t.voter_count, c.completed_voter_count
  order by score desc, first_votes desc, p.provider_id;
$$;

revoke execute on function public.submit_finalist_ballot(uuid, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.get_finalist_vote_summary() from public, anon, authenticated;
grant execute on function public.submit_finalist_ballot(uuid, text, text, text, text) to anon, authenticated;
grant execute on function public.get_finalist_vote_summary() to anon, authenticated;

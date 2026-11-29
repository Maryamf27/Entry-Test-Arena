begin;

-- A question keeps its original subject_id and syllabus provenance. This table
-- records additional exam-subject visibility without copying or rewriting it.
create table if not exists public.question_subject_associations (
  question_id uuid not null references public.questions(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete restrict,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  is_active boolean not null default false,
  alignment_status text not null default 'unconfirmed'
    check (alignment_status in ('unconfirmed', 'verified')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (question_id, subject_id)
);

comment on table public.question_subject_associations is
  'Additional exam-subject associations; questions.subject_id and original syllabus provenance remain unchanged.';
comment on column public.question_subject_associations.alignment_status is
  'Whether the question has a verified curriculum mapping for the associated subject.';

create index if not exists question_subject_associations_mock_idx
  on public.question_subject_associations(subject_id, status, is_active, question_id);

alter table public.question_subject_associations enable row level security;
revoke all on public.question_subject_associations from public, anon, authenticated;
grant all on public.question_subject_associations to service_role;

-- Allowlist the 19 reviewed MDCAT English records by the importer's stable,
-- normalized question_hash. The ambiguous indirect-speech question is omitted.
do $$
declare
  v_expected_hashes text[] := array[
    '9cc2198ed27873440ba8b4099bfba803',
    '0a5fee9914b8d6ddcb024ad47ebcda23',
    'd35dce5efa1dc4eff74db45dbe5de05e',
    '622513f677cb8b0210d4901014911867',
    '3674d7a46eafea59b9417ea69d9d2bb4',
    '2d286b53c1a1fa8ea8c42278f2aea6cf',
    'e4cb5e5dc68c3289382e60ca76ec44e4',
    'aef5e7aa2a342af28b5f9030ab40f481',
    'b53b4279528cc81db42d351b6cbf0abe',
    '837ad6cd9a7c41ce3480248bdedfebe7',
    '0fca7fd22c9ebde55f7249574d3bd4c6',
    '587a81a27ef872f04052f977695953fc',
    '16f067ec7f466c6bb0e838fc90fa37e0',
    'ef85bce23cb607722240a48d11c5857b',
    'bb4744d147cc1b23ca153f88485a08cb',
    'adea02d4f3431e023c905c68178842aa',
    'a0162ea8a46ad4182a8360bb7e721cf9',
    '9cfedf1964922340162e6e268c62bf5a',
    '054fe1be1ac3fe039f7559e74cc2c176'
  ];
  v_excluded_hash text := 'abfa1289c5b1c20b2ae14c70364edbd3';
  v_mdcat_english_id uuid;
  v_ecat_english_id uuid;
  v_matched integer;
begin
  select s.id into v_mdcat_english_id
    from public.subjects s
   where s.code = 'ENG' and s.subject_key = 'english' and s.exam_key = 'mdcat';
  select s.id into v_ecat_english_id
    from public.subjects s
   where s.code = 'ECAT_ENG'
     and s.subject_key = 'ecat_english'
     and s.exam_key = 'ecat'
     and s.category_key = 'pre_engineering';

  if v_mdcat_english_id is null or v_ecat_english_id is null then
    raise exception 'shared English association requires MDCAT English and ECAT English subjects';
  end if;

  select count(*) into v_matched
    from public.questions q
   where q.question_hash = any(v_expected_hashes)
     and q.subject_id = v_mdcat_english_id
     and q.is_active;
  if v_matched <> cardinality(v_expected_hashes) then
    raise exception 'expected % active MDCAT English questions by hash, found %',
      cardinality(v_expected_hashes), v_matched;
  end if;

  if exists (
    select 1
      from public.questions q
     where q.question_hash = any(v_expected_hashes)
       and (q.subject_id <> v_mdcat_english_id or not q.is_active)
  ) then
    raise exception 'an allowlisted shared question has unexpected MDCAT ownership or inactive source state';
  end if;

  if exists (
    select 1
      from public.question_subject_associations a
      join public.questions q on q.id = a.question_id
     where q.question_hash = v_excluded_hash
       and a.subject_id = v_ecat_english_id
  ) then
    raise exception 'excluded indirect-speech question already has an ECAT English association';
  end if;

  insert into public.question_subject_associations
    (question_id, subject_id, status, is_active, alignment_status)
  select q.id, v_ecat_english_id, 'draft', false, 'unconfirmed'
    from public.questions q
   where q.question_hash = any(v_expected_hashes)
     and q.subject_id = v_mdcat_english_id
     and q.is_active
  on conflict (question_id, subject_id) do nothing;

  if (select count(*)
        from public.question_subject_associations a
        join public.questions q on q.id = a.question_id
       where a.subject_id = v_ecat_english_id
         and q.question_hash = any(v_expected_hashes)) <> cardinality(v_expected_hashes)
     or exists (
       select 1
         from public.question_subject_associations a
         join public.questions q on q.id = a.question_id
        where a.subject_id = v_ecat_english_id
          and q.question_hash = any(v_expected_hashes)
          and (a.status <> 'draft' or a.is_active or a.alignment_status <> 'unconfirmed')
     ) then
    raise exception 'shared English associations are not all draft, inactive, and curriculum-unconfirmed';
  end if;
end
$$;

-- One source of truth for mock availability and selection. Shared questions
-- enter a mock only after their exam-subject association is published/active.
create or replace function public.mock_question_ids_for_subject(p_subject_id uuid)
returns table (question_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select q.id
    from public.questions q
   where q.is_active
     and (
       q.subject_id = p_subject_id
       or exists (
         select 1
           from public.question_subject_associations a
          where a.question_id = q.id
            and a.subject_id = p_subject_id
            and a.status = 'published'
            and a.is_active
       )
     );
$$;
revoke all on function public.mock_question_ids_for_subject(uuid) from public, anon, authenticated;
grant execute on function public.mock_question_ids_for_subject(uuid) to service_role;
do $$
declare
  v_attempt_owner name;
begin
  select r.rolname into v_attempt_owner
    from pg_proc p
    join pg_roles r on r.oid = p.proowner
   where p.oid = 'public.start_mock_attempt(uuid,uuid)'::regprocedure;
  execute format(
    'grant execute on function public.mock_question_ids_for_subject(uuid) to %I',
    v_attempt_owner
  );
end
$$;

create or replace function public.count_mock_questions_for_subject(p_subject_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
    from public.mock_question_ids_for_subject(p_subject_id);
$$;
revoke all on function public.count_mock_questions_for_subject(uuid) from public, anon, authenticated;
grant execute on function public.count_mock_questions_for_subject(uuid) to service_role;

-- Practice can use a reviewed exam-subject association while the source
-- question remains active. Association draft/inactive state continues to keep
-- that item out of mock tests until explicitly published and activated.
create or replace function public.sample_practice_questions(
  p_subject_id  uuid    default null,
  p_unit_id     uuid    default null,
  p_topic_id    uuid    default null,
  p_slo_node_id uuid    default null,
  p_difficulty  text    default null,
  p_limit       integer default 10
)
returns table (
  id               uuid,
  subject_id       uuid,
  syllabus_node_id uuid,
  unit_id          uuid,
  topic_id         uuid,
  slo_node_id      uuid,
  slo_reference    text,
  question         text,
  options          jsonb,
  difficulty       text,
  created_at       timestamptz
)
language sql
volatile
security invoker
set search_path = ''
as $$
  select q.id,
         q.subject_id,
         q.syllabus_node_id,
         q.unit_id,
         q.topic_id,
         q.slo_node_id,
         q.slo_reference::text,
         q.question::text,
         to_jsonb(q.options),
         q.difficulty::text,
         q.created_at
    from public.questions q
   where q.is_active
     and (
       p_subject_id is null
       or q.subject_id = p_subject_id
       or exists (
         select 1
           from public.question_subject_associations a
          where a.question_id = q.id
            and a.subject_id = p_subject_id
       )
     )
     and (p_unit_id     is null or q.unit_id     = p_unit_id)
     and (p_topic_id    is null or q.topic_id    = p_topic_id)
     and (p_slo_node_id is null or q.slo_node_id = p_slo_node_id)
     and (p_difficulty  is null or q.difficulty  = p_difficulty)
   order by random()
   limit least(greatest(coalesce(p_limit, 10), 1), 50);
$$;
revoke all on function public.sample_practice_questions(uuid, uuid, uuid, uuid, text, integer)
  from public, anon, authenticated;
grant execute on function public.sample_practice_questions(uuid, uuid, uuid, uuid, text, integer)
  to service_role;

-- Preserve the existing attempt lifecycle and only route its two question
-- eligibility checks through the shared mock selector above.
create or replace function public.start_mock_attempt(p_user_id uuid, p_test_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_test public.tests%rowtype;
  v_config public.mock_test_configs%rowtype;
  v_attempt_id uuid;
  v_total integer := 0;
  v_available integer;
  v_subject_id uuid;
  v_subject record;
begin
  select * into v_test from public.tests t
   where t.id=p_test_id and t.test_type='mock' and t.status='published';
  if not found then raise exception 'mock_not_available'; end if;
  select * into v_config from public.mock_test_configs c where c.test_id=p_test_id;
  if not found then raise exception 'mock_not_configured'; end if;
  if v_test.duration_seconds is null or v_test.duration_seconds<60 then raise exception 'invalid_duration'; end if;
  if not exists(select 1 from auth.users u where u.id=p_user_id) then raise exception 'user_not_found'; end if;
  insert into public.profiles(user_id) values(p_user_id) on conflict(user_id) do nothing;
  perform pg_advisory_xact_lock(hashtextextended('mock:' || p_user_id::text || ':' || p_test_id::text,0));

  select a.id into v_attempt_id from public.attempts a
   where a.user_id=p_user_id and a.test_id=p_test_id and a.status='in_progress' and a.expires_at<=now()
   order by a.started_at desc limit 1 for update;
  if v_attempt_id is not null then
    perform public.submit_mock_attempt(v_attempt_id,p_user_id,true);
    v_attempt_id := null;
  end if;
  select a.id into v_attempt_id from public.attempts a
   where a.user_id=p_user_id and a.test_id=p_test_id and a.status='in_progress' and a.expires_at>now()
   order by a.started_at desc limit 1 for update;
  if v_attempt_id is not null then return v_attempt_id; end if;

  if jsonb_typeof(v_config.question_distribution)<>'object'
     or (select count(*) from jsonb_each_text(v_config.question_distribution))=0 then
    raise exception 'invalid_distribution';
  end if;
  for v_subject in select key,value from jsonb_each_text(v_config.question_distribution) loop
    if v_subject.value !~ '^[1-9][0-9]*$' then raise exception 'invalid_distribution'; end if;
    select s.id into v_subject_id from public.subjects s
     where s.subject_key=v_subject.key and s.exam_key=v_config.exam_key
       and s.category_key is not distinct from v_config.category_key;
    if v_subject_id is null then raise exception 'invalid_distribution'; end if;
    select count(*) into v_available from public.mock_question_ids_for_subject(v_subject_id);
    if v_available<v_subject.value::integer then
      raise exception 'insufficient_coverage:%:%:%',v_subject.key,v_available,v_subject.value;
    end if;
    v_total := v_total + v_subject.value::integer;
  end loop;
  if v_total<1 or v_total>500 then raise exception 'invalid_distribution'; end if;

  insert into public.attempts(user_id,test_id,status,started_at,expires_at)
    values(p_user_id,p_test_id,'in_progress',now(),now()+make_interval(secs=>v_test.duration_seconds))
    returning id into v_attempt_id;
  for v_subject in select key,value from jsonb_each_text(v_config.question_distribution) loop
    v_subject_id := null;
    select s.id into v_subject_id from public.subjects s
     where s.subject_key=v_subject.key and s.exam_key=v_config.exam_key
       and s.category_key is not distinct from v_config.category_key;
    if v_subject_id is null then raise exception 'invalid_distribution'; end if;
    insert into public.mock_attempt_questions(attempt_id,question_id,position)
    select v_attempt_id,selected.question_id,
      (select count(*) from public.mock_attempt_questions x where x.attempt_id=v_attempt_id)+row_number() over ()
      from (
        select eligible.question_id from public.mock_question_ids_for_subject(v_subject_id) eligible
        order by random() limit v_subject.value::integer
      ) selected;
  end loop;
  update public.mock_attempt_questions set position=position+1000000 where attempt_id=v_attempt_id;
  with randomized as (
    select question_id,row_number() over(order by random())::integer as new_position
      from public.mock_attempt_questions where attempt_id=v_attempt_id
  )
  update public.mock_attempt_questions mq set position=r.new_position from randomized r
   where mq.attempt_id=v_attempt_id and mq.question_id=r.question_id;
  return v_attempt_id;
end;
$$;
revoke all on function public.start_mock_attempt(uuid,uuid) from public,anon,authenticated;
grant execute on function public.start_mock_attempt(uuid,uuid) to service_role;

commit;

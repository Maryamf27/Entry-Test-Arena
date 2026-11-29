-- Isolated, synthetic schema for the shared-question migration test.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;

create schema auth;
create table auth.users (id uuid primary key);

create table public.subjects (
  id uuid primary key,
  code text not null,
  subject_key text not null,
  exam_key text not null,
  category_key text
);
insert into public.subjects (id, code, subject_key, exam_key, category_key) values
  ('00000000-0000-4000-8000-000000000e01', 'ENG', 'english', 'mdcat', null),
  ('00000000-0000-4000-8000-000000000e02', 'ECAT_ENG', 'ecat_english', 'ecat', 'pre_engineering');

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id),
  syllabus_node_id uuid not null,
  unit_id uuid not null,
  topic_id uuid not null,
  slo_node_id uuid not null,
  slo_reference text not null,
  question text not null,
  options jsonb not null,
  difficulty text not null,
  question_hash text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.questions
  (subject_id, syllabus_node_id, unit_id, topic_id, slo_node_id, slo_reference,
   question, options, difficulty, question_hash, is_active)
select '00000000-0000-4000-8000-000000000e01',
       '00000000-0000-4000-8000-000000000f01',
       '00000000-0000-4000-8000-000000000f02',
       '00000000-0000-4000-8000-000000000f03',
       '00000000-0000-4000-8000-000000000f04',
       case when n = 1 then '1.2' else '2.1' end,
       'Synthetic original MDCAT English question ' || n,
       '["a","b","c","d"]'::jsonb,
       'easy',
       question_hash,
       true
  from unnest(array[
    '957d683abe1fd55f8de6f62903a1cb56',
    'ff2a4484798d54a6ff8364699ba391d9',
    'd35dce5efa1dc4eff74db45dbe5de05e',
    '622513f677cb8b0210d4901014911867',
    '3674d7a46eafea59b9417ea69d9d2bb4',
    '2d286b53c1a1fa8ea8c42278f2aea6cf',
    'a66c4d0593c33afcf1adab1ebb7d7b99',
    'aef5e7aa2a342af28b5f9030ab40f481',
    'b53b4279528cc81db42d351b6cbf0abe',
    '837ad6cd9a7c41ce3480248bdedfebe7',
    '0fca7fd22c9ebde55f7249574d3bd4c6',
    '25d88da4ae7510e3a2a8a707557e7b89',
    '8a16259f688e8b50c54f2b564693e151',
    '8690285180bb97024426f159db56fd4a',
    '1842cbb72a93b58e4a49f1a3c650e86a',
    'adea02d4f3431e023c905c68178842aa',
    'a0162ea8a46ad4182a8360bb7e721cf9',
    'cec12682f947ede8e9a54f7234c247f3',
    'ec2835412acc1e79d80ac6cc199128e1',
    '94678e1e091fce37b7f9f4886abca05c'
  ]) with ordinality as expected(question_hash, n);

create table public.question_baseline as
select id, subject_id, syllabus_node_id, unit_id, topic_id, slo_node_id,
       slo_reference, question_hash, is_active
  from public.questions;

create table public.tests (
  id uuid primary key,
  test_type text not null,
  status text not null,
  duration_seconds integer
);
create table public.mock_test_configs (
  test_id uuid primary key references public.tests(id),
  question_distribution jsonb not null,
  exam_key text not null,
  category_key text
);
create table public.profiles (user_id uuid primary key);
create table public.attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  test_id uuid not null,
  status text not null,
  started_at timestamptz not null,
  expires_at timestamptz not null
);
create table public.mock_attempt_questions (
  attempt_id uuid not null,
  question_id uuid not null,
  position integer not null,
  primary key (attempt_id, question_id),
  unique (attempt_id, position)
);
create function public.submit_mock_attempt(uuid, uuid, boolean default false)
returns jsonb language sql as $$ select '{}'::jsonb $$;

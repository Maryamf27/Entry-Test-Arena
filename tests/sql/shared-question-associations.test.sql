\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

create function pg_temp.assert(p_ok boolean, p_name text) returns void
language plpgsql as $$
begin
  if p_ok is not true then raise exception 'FAIL - %', p_name; end if;
  raise notice 'ok - %', p_name;
end $$;

select pg_temp.assert(
  (select count(*) = 19 from public.question_subject_associations
    where subject_id = '00000000-0000-4000-8000-000000000e02'),
  'exactly 19 ECAT English associations were inserted');
select pg_temp.assert(
  (select count(*) = 19 from public.question_subject_associations
    where subject_id = '00000000-0000-4000-8000-000000000e02'
      and status = 'draft' and not is_active and alignment_status = 'unconfirmed'),
  'all ECAT associations remain draft, inactive, and unconfirmed');
select pg_temp.assert(
  not exists (select 1 from public.question_subject_associations a
    join public.questions q on q.id = a.question_id
    where a.subject_id = '00000000-0000-4000-8000-000000000e02'
      and q.question_hash = '94678e1e091fce37b7f9f4886abca05c'),
  'excluded indirect-speech question has no ECAT association');
select pg_temp.assert(
  not exists (
    select 1 from public.question_baseline b
    full join public.questions q using (id)
    where b.id is null or q.id is null
       or b.subject_id is distinct from q.subject_id
       or b.syllabus_node_id is distinct from q.syllabus_node_id
       or b.unit_id is distinct from q.unit_id
       or b.topic_id is distinct from q.topic_id
       or b.slo_node_id is distinct from q.slo_node_id
       or b.slo_reference is distinct from q.slo_reference
       or b.question_hash is distinct from q.question_hash
       or b.is_active is distinct from q.is_active
  ),
  'original MDCAT question IDs, ownership, syllabus references, hashes, and activity are unchanged');
select pg_temp.assert(
  (select count(*) = 19 from public.sample_practice_questions(
    '00000000-0000-4000-8000-000000000e02', null, null, null, null, 50)),
  'ECAT practice retrieves the 19 explicit associations');
select pg_temp.assert(
  (select count(*) = 20 from public.sample_practice_questions(
    '00000000-0000-4000-8000-000000000e01', null, null, null, null, 50)),
  'MDCAT English practice retains all 20 original questions');
select pg_temp.assert(
  (select count(*) = 0 from public.mock_question_ids_for_subject(
    '00000000-0000-4000-8000-000000000e02'))
  and (select public.count_mock_questions_for_subject(
    '00000000-0000-4000-8000-000000000e02') = 0),
  'draft, inactive ECAT associations are not mock-eligible');
select pg_temp.assert(
  (select count(*) = 20 from public.mock_question_ids_for_subject(
    '00000000-0000-4000-8000-000000000e01')),
  'MDCAT mock selection retains original subject ownership');

-- A scratch-only published association proves the ECAT mock selector can reach
-- a shared question after the normal review/activation workflow.
update public.question_subject_associations a
   set status = 'published', is_active = true
  from public.questions q
 where q.id = a.question_id
   and a.subject_id = '00000000-0000-4000-8000-000000000e02'
   and q.question_hash = '957d683abe1fd55f8de6f62903a1cb56';

insert into auth.users values ('00000000-0000-4000-8000-000000000e10');
insert into public.tests (id, test_type, status, duration_seconds) values
  ('00000000-0000-4000-8000-000000000e11', 'mock', 'published', 3600),
  ('00000000-0000-4000-8000-000000000e12', 'mock', 'published', 3600);
insert into public.mock_test_configs (test_id, question_distribution, exam_key, category_key) values
  ('00000000-0000-4000-8000-000000000e11', '{"ecat_english":1}', 'ecat', 'pre_engineering'),
  ('00000000-0000-4000-8000-000000000e12', '{"english":1}', 'mdcat', null);

select public.start_mock_attempt(
  '00000000-0000-4000-8000-000000000e10',
  '00000000-0000-4000-8000-000000000e11') as ecat_attempt_id \gset
select pg_temp.assert(
  (select count(*) = 1 from public.mock_attempt_questions mq
    join public.questions q on q.id = mq.question_id
   where mq.attempt_id = :'ecat_attempt_id'::uuid
     and q.question_hash = '957d683abe1fd55f8de6f62903a1cb56'),
  'ECAT mock attempt selects through the published exam-subject association');

select public.start_mock_attempt(
  '00000000-0000-4000-8000-000000000e10',
  '00000000-0000-4000-8000-000000000e12') as mdcat_attempt_id \gset
select pg_temp.assert(
  (select count(*) = 1 from public.mock_attempt_questions mq
    join public.questions q on q.id = mq.question_id
   where mq.attempt_id = :'mdcat_attempt_id'::uuid
     and q.subject_id = '00000000-0000-4000-8000-000000000e01'),
  'MDCAT mock attempt selection remains tied to original subject ownership');

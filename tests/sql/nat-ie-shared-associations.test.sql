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
  (select count(*) = 44 from public.question_subject_associations a
     join public.subjects s on s.id = a.subject_id
    where s.exam_key = 'nts_nat'),
  '44 NAT-IE science associations exist (14 Physics, 16 Chemistry, 14 Mathematics) after two migration runs');
select pg_temp.assert(
  (select count(*) = 14 from public.question_subject_associations a
     join public.subjects s on s.id = a.subject_id where s.subject_key = 'nat_ie_physics')
  and (select count(*) = 16 from public.question_subject_associations a
     join public.subjects s on s.id = a.subject_id where s.subject_key = 'nat_ie_chemistry')
  and (select count(*) = 14 from public.question_subject_associations a
     join public.subjects s on s.id = a.subject_id where s.subject_key = 'nat_ie_mathematics'),
  'per-subject association counts match the reviewed allowlist');
select pg_temp.assert(
  (select count(*) = 44 from public.question_subject_associations a
     join public.subjects s on s.id = a.subject_id
    where s.exam_key = 'nts_nat'
      and a.status = 'draft' and not a.is_active and a.alignment_status = 'unconfirmed'),
  'all NAT-IE associations start draft, inactive and curriculum-unconfirmed');
select pg_temp.assert(
  not exists (select 1 from public.question_subject_associations a
     join public.questions q on q.id = a.question_id
    where q.question_hash in (repeat('0', 32), repeat('1', 32), repeat('2', 32))),
  'non-allowlisted ECAT questions receive no NAT-IE association');
select pg_temp.assert(
  not exists (
    select 1 from public.nat_question_baseline b
    full join (select * from public.questions where subject_id in
      (select id from public.subjects where exam_key = 'ecat')) q using (id)
    where b.id is null or q.id is null
       or b.subject_id is distinct from q.subject_id
       or b.slo_reference is distinct from q.slo_reference
       or b.question_hash is distinct from q.question_hash
       or b.is_active is distinct from q.is_active
  ),
  'ECAT question ownership, provenance, hashes and activity are unchanged');
select pg_temp.assert(
  (select bool_and(public.count_mock_questions_for_subject(s.id) = 0)
     from public.subjects s where s.exam_key = 'nts_nat'),
  'draft NAT-IE associations are not mock-eligible');
-- Promote exactly as an operator would.
\i ../../scripts/sql/promote-nat-ie-shared-questions.sql

select pg_temp.assert(
  (select count(*) = 44 from public.question_subject_associations a
     join public.subjects s on s.id = a.subject_id
    where s.exam_key = 'nts_nat'
      and a.status = 'published' and a.is_active and a.alignment_status = 'unconfirmed'),
  'promotion publishes all 44 associations and leaves alignment unconfirmed');
select pg_temp.assert(
  (select public.count_mock_questions_for_subject(id) = 14 from public.subjects where subject_key = 'nat_ie_physics')
  and (select public.count_mock_questions_for_subject(id) = 16 from public.subjects where subject_key = 'nat_ie_chemistry')
  and (select public.count_mock_questions_for_subject(id) = 14 from public.subjects where subject_key = 'nat_ie_mathematics'),
  'NAT-IE sections expose exactly their promoted questions to mocks');
select pg_temp.assert(
  (select public.count_mock_questions_for_subject(id) = 15 from public.subjects where subject_key = 'ecat_physics'),
  'ECAT Physics keeps its own questions (14 shared plus 1 not shared) and gains none');

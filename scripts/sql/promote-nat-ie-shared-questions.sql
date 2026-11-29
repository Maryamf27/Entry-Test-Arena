-- Promote the reviewed ECAT-sourced NAT-IE Physics, Chemistry and Mathematics
-- associations so they become eligible for NAT-IE mock selection.
--
-- Run manually, after reviewing the draft associations and after the migration
-- 20261129000100_nat_ie_shared_science_questions.sql has been applied.
-- alignment_status is deliberately left 'unconfirmed': NTS publishes no
-- Physics, Chemistry or Mathematics chapter list, so no curriculum mapping can
-- be marked verified.
--
-- Usage: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f scripts/sql/promote-nat-ie-shared-questions.sql
begin;

with promoted as (
  update public.question_subject_associations a
     set status = 'published',
         is_active = true,
         updated_at = now()
    from public.subjects target
    join public.questions q on true
    join public.subjects source on source.id = q.subject_id
   where a.subject_id = target.id
     and a.question_id = q.id
     and target.exam_key = 'nts_nat'
     and target.subject_key in ('nat_ie_physics', 'nat_ie_chemistry', 'nat_ie_mathematics')
     and source.exam_key = 'ecat'
     and q.is_active
     and a.status = 'draft'
  returning target.subject_key
)
select subject_key, count(*) as promoted
  from promoted
 group by subject_key
 order by subject_key;

-- Fail (and roll back) unless each NAT-IE science section can fill its 10-question slot.
do $$
declare
  v_subject record;
  v_available integer;
begin
  for v_subject in
    select s.id, s.subject_key
      from public.subjects s
     where s.exam_key = 'nts_nat'
       and s.subject_key in ('nat_ie_physics', 'nat_ie_chemistry', 'nat_ie_mathematics')
  loop
    v_available := public.count_mock_questions_for_subject(v_subject.id);
    if v_available < 10 then
      raise exception 'NAT-IE section % has only % mock-eligible questions (needs 10)', v_subject.subject_key, v_available;
    end if;
    raise notice '% mock-eligible questions: %', v_subject.subject_key, v_available;
  end loop;
end
$$;

commit;

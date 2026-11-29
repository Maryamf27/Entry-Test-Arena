begin;

create or replace function public.count_practice_questions_for_subject(p_subject_id uuid)
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select count(*)::integer
    from public.questions q
   where q.is_active
     and (
       q.subject_id = p_subject_id
       or exists (
         select 1
           from public.question_subject_associations a
          where a.question_id = q.id
            and a.subject_id = p_subject_id
       )
     );
$$;

revoke all on function public.count_practice_questions_for_subject(uuid) from public, anon, authenticated;
grant execute on function public.count_practice_questions_for_subject(uuid) to service_role;

commit;

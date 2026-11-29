begin;

-- NAT-IE Physics, Chemistry and Mathematics share the reviewed basic-level
-- subset of the existing ECAT Pre-Engineering bank (both track syllabi are
-- HSSC Pre-Engineering based; NTS publishes no chapter list for NAT-IE).
-- Questions keep their ECAT ownership and syllabus provenance. This only adds
-- draft, inactive, curriculum-unconfirmed NAT-IE associations, which stay out
-- of mocks until promoted by scripts/sql/promote-nat-ie-shared-questions.sql.
--
-- Prerequisite: the ECAT datasets must already be imported
-- (npm run import:questions:all -- --track ecat). The migration fails loudly,
-- writing nothing, if any allowlisted question is missing or inactive.
do $$
declare
  v_pair record;
  v_source_id uuid;
  v_target_id uuid;
  v_matched integer;
  v_total integer;
begin
  for v_pair in
    select * from (values
    ('ecat_physics', 'nat_ie_physics', array[
      '85d85b4b350b0a9821a75666d45dd4aa',
      '9e4fb0ef2c36ad855134994fd01c634b',
      'aa1227bd343cd9b2a4562557019c54fe',
      'fa8de5b1d5d9063af5d00a85ff558b94',
      '00519a9058a7337481baa6dc56d7c8c8',
      'c637414801c3eac1d71c88e0ae9b6b49',
      'cfb1235a53a336e86cbdc6c13d9e0cab',
      'f0098a24fecac5244c926cb03f1404f7',
      '22ee7d82103d3da7477336cb6f5227a7',
      '830b035e4a8c12334a5e0cef89f3b898',
      '935beb095da2c827ef7f3da842971624',
      'fb3f8cf6c0c5de52b72df712607c9c53',
      'fdad8f214fec8d32559e6d9104e3c91c',
      'f025d557c31a7e88e82ca2cad25b89ef'
    ]),
    ('ecat_chemistry', 'nat_ie_chemistry', array[
      'c7d87791d5fc2f215d3ba0552780c45b',
      '2e7d2590a0223a53cdcb93462fe54de0',
      'dc384ede5c432154085715a7ac37603e',
      '0a6c3f30907436cde6d01776f12f873e',
      'c1060d7e7dc01d4815b7f3c3e4889a4c',
      '068cc55bb4fde60210f43944045a99fc',
      '81dcf689679b58d850d44e17921567fb',
      '6e28c7a043412a956058cd7a6a232299',
      '3bd828c65fc670093fa2e453dd3b8b46',
      'e85c1b278fa664c373b240f285c809ba',
      '1a2437c33a63aa2087716ca1054d35d2',
      '6eb837b5f2b1e30bf9587c205951ebb4',
      'd8a9269cf0f67ec6a9f8b30bb7db8338',
      '817e9b5c36fab037e46576adcaa6b13e',
      '16385cfd79981be91031d4981eb36a16',
      '09f567b4e98ee25565351f9963c56cbb'
    ]),
    ('ecat_mathematics', 'nat_ie_mathematics', array[
      '2972719694685083871273d73f769ad4',
      '2621e88c6ee6773e7d4a9e8af84847be',
      '49165a1b3ed9b07e41147311f6affed1',
      '138343b8986bc67dba40e8b5c8622ce9',
      'dbac89e16b5e7260347f83b2df2aee4f',
      '9d3fc76f4f6f6515b7cfaa1c0bb412d5',
      '290a396bec537df82cb4e765896f1a80',
      '3fb07afca8dbbf9604143a6f0b3c19bb',
      'c079e1ada68a35e966552e53f35b5b8c',
      '9300ee0fd77b067f47f1fda72711cbf3',
      '4e574525bbab92eb25d591a7a287b2ae',
      'dc9f8fbb67d0d5cfd83dd29b2ecbd30b',
      '0c9bddd14bd8966d5752757b667af54e',
      '49302878941628dffd95e2760ffe68cd'
    ])
    ) as pairs(source_key, target_key, hashes)
  loop
    select s.id into v_source_id
      from public.subjects s
     where s.subject_key = v_pair.source_key
       and s.exam_key = 'ecat'
       and s.category_key = 'pre_engineering';
    select s.id into v_target_id
      from public.subjects s
     where s.subject_key = v_pair.target_key
       and s.exam_key = 'nts_nat'
       and s.category_key = 'nat_ie';
    if v_source_id is null or v_target_id is null then
      raise exception 'NAT-IE shared association requires subjects % and %', v_pair.source_key, v_pair.target_key;
    end if;

    select count(*) into v_matched
      from public.questions q
     where q.question_hash = any(v_pair.hashes)
       and q.subject_id = v_source_id
       and q.is_active;
    if v_matched <> cardinality(v_pair.hashes) then
      raise exception 'expected % active % questions by hash, found %; import the ECAT datasets first',
        cardinality(v_pair.hashes), v_pair.source_key, v_matched;
    end if;

    if exists (
      select 1
        from public.questions q
       where q.question_hash = any(v_pair.hashes)
         and (q.subject_id <> v_source_id or not q.is_active)
    ) then
      raise exception 'an allowlisted % question has unexpected ownership or inactive source state', v_pair.source_key;
    end if;

    insert into public.question_subject_associations
      (question_id, subject_id, status, is_active, alignment_status)
    select q.id, v_target_id, 'draft', false, 'unconfirmed'
      from public.questions q
     where q.question_hash = any(v_pair.hashes)
       and q.subject_id = v_source_id
       and q.is_active
    on conflict (question_id, subject_id) do nothing;

    select count(*) into v_total
      from public.question_subject_associations a
      join public.questions q on q.id = a.question_id
     where a.subject_id = v_target_id
       and q.question_hash = any(v_pair.hashes);
    if v_total <> cardinality(v_pair.hashes) then
      raise exception 'NAT-IE % associations incomplete: expected %, found %',
        v_pair.target_key, cardinality(v_pair.hashes), v_total;
    end if;
  end loop;
end
$$;

commit;

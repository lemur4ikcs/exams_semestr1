-- Both published and older clients call this RPC. Keep existing rows, permissions,
-- device clocks, unmarks and queued operations. IDs describe a type, not a catalog size.
create or replace function public.exam_sync_v1(p_user_id uuid, p_changes jsonb)
returns jsonb language plpgsql volatile security invoker set search_path = ''
as $sync$
declare
  owner_id uuid := auth.uid();
  k text; cell jsonb; v jsonb; base jsonb; patch jsonb;
  valid boolean; kind text; n numeric; s text; item jsonb; merged jsonb;
  subjects constant text[] := array['physics','analytic-geometry','calculus'];
begin
  if owner_id is null or p_user_id is distinct from owner_id then
    raise exception 'Sign in to your own account' using errcode = '42501';
  end if;
  if p_changes is null or jsonb_typeof(p_changes) <> 'object'
    or octet_length(p_changes::text) > 524288 then
    raise exception 'Invalid progress map' using errcode = '22023';
  end if;
  -- Pulls never create rows, take exclusive locks or rewrite state.
  if p_changes = '{}'::jsonb then
    select p.cells into base from exam_sync_private.progress p where p.user_id = owner_id;
    return coalesce(base, '{}'::jsonb);
  end if;
  if (select count(*) from jsonb_object_keys(p_changes)) > 2048 then
    raise exception 'Too many changes' using errcode = '22023';
  end if;
  for k, cell in select e.key,e.value from jsonb_each(p_changes) e loop
    if jsonb_typeof(cell) <> 'object' or not (cell ?& array['t','c','v']) then
      raise exception 'Invalid cell' using errcode = '22023';
    end if;
    if (cell - array['v','t','c']) <> '{}'::jsonb
      or jsonb_typeof(cell->'c') <> 'string'
      or (cell->>'c') collate "C" !~ '^[A-Za-z0-9_-]{1,80}$'
      or jsonb_typeof(cell->'t') <> 'number'
      or (cell->>'t') !~ '^[0-9]{1,16}$' then
      raise exception 'Invalid progress clock' using errcode = '22023';
    end if;
    n := (cell->>'t')::numeric;
    if n > 9007199254740991 then
      raise exception 'Progress clock out of range' using errcode = '22023';
    end if;
    v := cell->'v';
    if length(k)>120 then raise exception 'Progress key too long' using errcode = '22023'; end if;
    kind := case
      when k ~ '^physics:ticket:[1-9][0-9]{0,5}$' then 'ticket'
      when k ~ '^physics:formula:[1-9][0-9]{0,5}$' then 'flag'
      when k ~ '^geometry:ticket:[1-9][0-9]{0,5}$' then 'geometry'
      when k ~ '^calculus:ticket:[1-9][0-9]{0,5}$' then 'flag'
      when k ~ '^calculus:official:[1-9][0-9]{0,5}$' then 'rating'
      when k collate "C" ~ '^calculus:(card|proof|cloze):[A-Za-z0-9_-]+$' then split_part(k,':',2)
      when k collate "C" ~ '^result:(physics|analytic-geometry|calculus):[a-z][a-z0-9_-]{0,39}:[A-Za-z0-9_-]+$' then 'result'
      when k in ('active:physics','active:analytic-geometry','active:calculus','active:calculus-official') then 'active'
      when k in ('visit:last','pref:theme','pref:font-size','schedule:plan','schedule:daily') then k
      else null end;
    if kind is null then raise exception 'Unknown progress key' using errcode = '22023'; end if;
    if v = 'null'::jsonb then continue; end if;
    valid := case
      when kind = 'ticket' then v in ('"learned"','"repeat"','"both"')
      when kind = 'geometry' then v in ('"learned"','"repeat"')
      when kind in ('card','rating') then v in ('"known"','"repeat"')
      when kind = 'cloze' then v in ('"done"','"repeat"')
      when kind = 'result' then v in ('"known"','"done"','"repeat"')
      when kind in ('flag','proof') then v = 'true'::jsonb
      when kind = 'active' then jsonb_typeof(v) = 'number' and v::text ~ '^[1-9][0-9]{0,5}$'
      when kind = 'visit:last' and jsonb_typeof(v) = 'object' then
        v - array['subject','ticketId','mode'] = '{}'::jsonb
        and v->>'subject' = any(subjects)
        and jsonb_typeof(v->'ticketId') = 'number' and v->>'ticketId' ~ '^[1-9][0-9]{0,5}$'
        and jsonb_typeof(v->'mode') = 'string' and (v->>'mode') collate "C" ~ '^[a-z][a-z0-9_-]{0,39}$'
      when kind = 'pref:theme' then v in ('"system"','"light"','"dark"')
      when kind = 'pref:font-size' and jsonb_typeof(v)='number' then
        v::numeric between 14 and 22 and mod(v::numeric,0.5)=0
      when kind = 'schedule:plan' and jsonb_typeof(v)='object' then
        v - array['enabled','subjects'] = '{}'::jsonb and jsonb_typeof(v->'enabled')='boolean'
        and jsonb_typeof(v->'subjects')='object' and (v->'subjects') - subjects = '{}'::jsonb
      when kind = 'schedule:daily' and jsonb_typeof(v)='object' then
        v - array['date','done'] = '{}'::jsonb and v->>'date' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
        and jsonb_typeof(v->'done')='object' and (v->'done') - subjects = '{}'::jsonb
      else false end;
    if valid and kind = 'schedule:plan' then
      foreach s in array subjects loop
        item := v->'subjects'->s;
        valid := jsonb_typeof(item)='object' and item - array['dailyGoal','examDate']='{}'::jsonb
          and jsonb_typeof(item->'dailyGoal')='number' and item->>'dailyGoal' ~ '^([0-9]|[12][0-9]|30)$'
          and jsonb_typeof(item->'examDate')='string'
          and (item->>'examDate'='' or (item->>'examDate' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
               and pg_input_is_valid(item->>'examDate','date')));
        exit when valid is not true;
      end loop;
    elsif valid and kind = 'schedule:daily' then
      valid := pg_input_is_valid(v->>'date','date');
      foreach s in array subjects loop
        item := v->'done'->s;
        exit when valid is not true;
        valid := jsonb_typeof(item)='array' and jsonb_array_length(item)<=2048 and not exists(
          select 1 from jsonb_array_elements(item) id
          where jsonb_typeof(id)<>'number' or id::text !~ '^[1-9][0-9]{0,5}$');
      end loop;
    end if;
    if valid is not true then raise exception 'Invalid progress value' using errcode = '22023'; end if;
  end loop;

  -- Unique owner row linearizes concurrent first uploads and subsequent merges.
  insert into exam_sync_private.progress(user_id) values (owner_id)
    on conflict (user_id) do nothing;
  select p.cells into strict base from exam_sync_private.progress p
    where p.user_id = owner_id for update;
  select coalesce(jsonb_object_agg(e.key,e.value), '{}'::jsonb) into patch
    from jsonb_each(p_changes) e
    where not (base ? e.key)
       or ((e.value->>'t')::bigint, (e.value->>'c') collate "C") >
          ((base->e.key->>'t')::bigint, (base->e.key->>'c') collate "C");
  -- A day is an append-only set. Two offline devices can each have a different
  -- part of it. If even the newer copy was incomplete, advance its clock so
  -- clients with that copy cached also accept the union.
  if base #>> '{schedule:daily,v,date}' = p_changes #>> '{schedule:daily,v,date}' then
    cell := coalesce(patch->'schedule:daily',base->'schedule:daily');
    foreach s in array subjects loop
      select coalesce(jsonb_agg(distinct id order by id),'[]'::jsonb) into merged
        from jsonb_array_elements((base #> array['schedule:daily','v','done',s])
          || (p_changes #> array['schedule:daily','v','done',s])) id;
      cell := jsonb_set(cell,array['v','done',s],merged);
    end loop;
    if cell <> coalesce(patch->'schedule:daily',base->'schedule:daily') then
      cell := jsonb_set(cell,'{t}',to_jsonb(least((cell->>'t')::bigint+1,9007199254740991)));
    end if;
    if cell <> base->'schedule:daily' then
      patch := jsonb_set(patch,array['schedule:daily'],cell);
    end if;
  end if;
  if patch <> '{}'::jsonb then
    base := base || patch;
    if (select count(*) from jsonb_object_keys(base)) > 2048
      or octet_length(base::text) > 524288 then
      raise exception 'Progress storage limit' using errcode = '22023';
    end if;
    update exam_sync_private.progress p set cells = base where p.user_id = owner_id;
  end if;
  return base;
end;
$sync$;
revoke all on function public.exam_sync_v1(uuid,jsonb) from public, anon, authenticated;
grant execute on function public.exam_sync_v1(uuid,jsonb) to authenticated;

-- Public, read-only build check. Only the implementation fingerprint of the
-- named RPC is returned. The anonymous role cannot run the progress RPC.
create or replace function public.exam_sync_contract_v1()
returns text language sql stable security invoker set search_path = ''
as $check$
  select md5(replace(p.prosrc, chr(13), ''))
    from pg_proc p
   where p.oid = 'public.exam_sync_v1(uuid,jsonb)'::regprocedure
     and not p.prosecdef
     and has_function_privilege('authenticated',p.oid,'execute')
     and not has_function_privilege('anon',p.oid,'execute')
     and exists (select from pg_class c join pg_namespace n on c.relnamespace=n.oid
       where n.nspname='exam_sync_private' and c.relname='progress' and c.relrowsecurity);
$check$;
revoke all on function public.exam_sync_contract_v1() from public;
grant execute on function public.exam_sync_contract_v1() to anon, authenticated;

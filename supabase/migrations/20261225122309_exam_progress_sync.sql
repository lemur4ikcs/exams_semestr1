-- Per-account progress, unrelated fields merge atomically; null is a durable unmark.
-- Source rows stay out of public PostgREST schemas. No app-role access for guests.
create schema exam_sync_private;
revoke all on schema exam_sync_private from public, anon, authenticated;
grant usage on schema exam_sync_private to authenticated;

create table exam_sync_private.progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  cells jsonb not null default '{}'::jsonb,
  constraint progress_cells_size check (
    jsonb_typeof(cells) = 'object' and octet_length(cells::text) <= 524288
  )
);
alter table exam_sync_private.progress enable row level security;
revoke all on exam_sync_private.progress from public, anon, authenticated;
grant select (user_id,cells), insert (user_id), update (cells)
  on exam_sync_private.progress to authenticated;
create policy read_own on exam_sync_private.progress for select to authenticated
  using ((select auth.uid()) = user_id);
create policy insert_own on exam_sync_private.progress for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy update_own on exam_sync_private.progress for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create function public.exam_sync_v1(p_user_id uuid, p_changes jsonb)
returns jsonb language plpgsql volatile security invoker set search_path = ''
as $sync$
declare
  owner_id uuid := auth.uid();
  k text; cell jsonb; v jsonb; base jsonb; patch jsonb;
  valid boolean; kind text; n numeric; lim integer; s text; mode text;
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
    kind := case
      when k ~ '^physics:(ticket|formula):([1-9]|[1-4][0-9]|5[0-8])$' then split_part(k,':',2)
      when k ~ '^geometry:ticket:([1-9]|[1-6][0-9]|7[0-4])$' then 'geometry'
      when k ~ '^calculus:ticket:([1-9]|[1-6][0-9]|7[0-6])$' then 'studied'
      when k ~ '^calculus:card:card-[1-9][0-9]?-[0-9]{1,2}(-[0-9]{1,2})?$' then 'card'
      when k ~ '^calculus:proof:proof-[1-9][0-9]?-[0-9]{1,2}$' then 'proof'
      when k ~ '^calculus:cloze:cl-([1-9][0-9]?-[0-9]{1,2}|auto-[1-9][0-9]?-[0-9]{1,2}-[0-9]{1,2})$' then 'cloze'
      when k in ('active:physics','active:analytic-geometry','active:calculus') then 'active'
      when k = 'visit:last' then 'visit'
      else null end;
    if kind is null then raise exception 'Unknown progress key' using errcode = '22023'; end if;
    if v = 'null'::jsonb then continue; end if;
    valid := case
      when kind = 'ticket' then v in ('"learned"','"repeat"','"both"')
      when kind = 'geometry' then v in ('"learned"','"repeat"')
      when kind = 'card' then v in ('"known"','"repeat"')
      when kind = 'cloze' then v in ('"done"','"repeat"')
      when kind in ('formula','studied','proof') then v = 'true'::jsonb
      when kind in ('active','visit') then true
      else false end;
    if kind in ('active','visit') then
      if kind = 'visit' then
        if jsonb_typeof(v) <> 'object' then
          raise exception 'Invalid resume location' using errcode = '22023';
        end if;
        if not (v ?& array['subject','ticketId','mode'])
          or v - array['subject','ticketId','mode'] <> '{}'::jsonb then
          raise exception 'Invalid resume location' using errcode = '22023';
        end if;
        s := v->>'subject'; mode := v->>'mode';
        valid := case s when 'physics' then mode in ('notes','cards','log')
          when 'analytic-geometry' then mode in ('theory','trainer','gaps')
          when 'calculus' then mode in ('theory','trainers') else false end;
        v := v->'ticketId';
      else
        s := split_part(k,':',2);
      end if;
      lim := case s when 'physics' then 58 when 'analytic-geometry' then 74 when 'calculus' then 76 else 0 end;
      valid := valid and jsonb_typeof(v) = 'number' and v::text ~ '^[1-9][0-9]?$';
      if valid then valid := v::text::integer <= lim; end if;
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

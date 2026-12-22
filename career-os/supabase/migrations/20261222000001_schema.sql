-- MY CAREER OS スキーマ
-- 個人専用アプリ: すべてのユーザーデータに owner_id を持たせ、RLS で本人のみ読み書き可能にする。
-- 業界マスタ (industries) のみ認証済みユーザーが読み取り専用で参照する。

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- updated_at 自動更新
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- 企業名の正規化 (重複判定用)
create or replace function public.company_name_key(n text) returns text
language sql immutable set search_path = '' as $$
  select lower(regexp_replace(
    translate(coalesce(n, ''), '（）＆　', '()& '),
    '(株式会社|有限会社|合同会社|合資会社|合名会社|\(株\)|\(有\)|㈱|㈲|\s)', '', 'g'))
$$;

-- ───────── 業界マスタ ─────────
create table if not exists public.industries (
  id          text primary key,
  parent_id   text references public.industries(id) on delete cascade,
  name        text not null,
  sort_order  int  not null default 0
);

-- ───────── 企業 ─────────
create table if not exists public.companies (
  id                 uuid primary key default gen_random_uuid(),
  owner_id           uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name               text not null check (length(trim(name)) > 0),
  name_key           text generated always as (public.company_name_key(name)) stored,
  name_kana          text,
  name_en            text,
  corporate_number   text check (corporate_number is null or corporate_number ~ '^[0-9]{13}$'),
  edinet_code        text,
  securities_code    text,
  website            text,
  recruit_url        text,
  logo_url           text,
  address            text,
  prefecture         text,
  work_locations     text[] not null default '{}',
  founded            text,
  representative     text,
  employees          int check (employees is null or employees >= 0),
  capital            bigint,
  listing_status     text not null default 'unknown'
                     check (listing_status in ('prime','standard','growth','listed_other','unlisted','unknown')),
  capital_type       text not null default 'unknown' check (capital_type in ('domestic','foreign','unknown')),
  business_type      text not null default 'unknown' check (business_type in ('btob','btoc','both','unknown')),
  size_category      text not null default 'unknown' check (size_category in ('large','mid','small','unknown')),
  industry_label     text,
  business_summary   text,
  description        text,
  features           text[] not null default '{}',
  tags               text[] not null default '{}',
  data_origin        text not null default 'manual'
                     check (data_origin in ('manual','edinet_csv','gbizinfo','houjin','ai_discovery','csv','sample')),
  is_sample          boolean not null default false,
  verification       text not null default 'unverified' check (verification in ('unverified','verified')),
  source_note        text,
  last_researched_at timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
-- 重複登録の防止: 法人番号があれば法人番号で、なければ正規化した企業名で一意
create unique index if not exists companies_owner_cn_uniq
  on public.companies(owner_id, corporate_number) where corporate_number is not null;
create unique index if not exists companies_owner_namekey_uniq
  on public.companies(owner_id, name_key) where corporate_number is null;
create index if not exists companies_owner_idx on public.companies(owner_id);
create index if not exists companies_name_trgm on public.companies using gin (name extensions.gin_trgm_ops);
create index if not exists companies_pref_idx on public.companies(owner_id, prefecture);

create table if not exists public.company_industries (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  company_id  uuid not null references public.companies(id) on delete cascade,
  industry_id text not null references public.industries(id),
  is_primary  boolean not null default false,
  created_at  timestamptz not null default now(),
  unique (company_id, industry_id)
);
create index if not exists company_industries_ind_idx on public.company_industries(industry_id);

-- ───────── 情報源 ─────────
create table if not exists public.sources (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  company_id   uuid references public.companies(id) on delete cascade,
  url          text,
  title        text,
  publisher    text,
  source_type  text not null default 'manual'
               check (source_type in ('official','official_recruit','government','third_party','ai','manual','csv')),
  retrieved_at timestamptz,
  published_at timestamptz,
  note         text,
  created_at   timestamptz not null default now()
);
create index if not exists sources_company_idx on public.sources(company_id);

-- ───────── 年度別採用情報 (企業情報と分離) ─────────
create table if not exists public.recruitment (
  id                   uuid primary key default gen_random_uuid(),
  owner_id             uuid not null default auth.uid() references auth.users(id) on delete cascade,
  company_id           uuid not null references public.companies(id) on delete cascade,
  graduation_year      int  not null check (graduation_year between 2020 and 2100),
  status               text not null default 'unknown'
                       check (status in ('open','planned','unknown','closed','none_confirmed')),
  job_types            text[] not null default '{}',
  work_locations       text[] not null default '{}',
  starting_salary      int,
  starting_salary_note text,
  benefits             text,
  annual_holidays      int check (annual_holidays is null or annual_holidays between 0 and 366),
  requirements         text,
  entry_url            text,
  deadline             date,
  selection_flow       text[] not null default '{}',
  notes                text,
  source_id            uuid references public.sources(id) on delete set null,
  checked_at           timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (company_id, graduation_year)
);

-- ───────── 財務情報 (年度・出典つき) ─────────
create table if not exists public.company_financials (
  id               uuid primary key default gen_random_uuid(),
  owner_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  company_id       uuid not null references public.companies(id) on delete cascade,
  fiscal_year      text not null,
  revenue          bigint,
  operating_income bigint,
  net_income       bigint,
  average_salary   int,
  average_age      numeric(4,1),
  employees        int,
  source_id        uuid references public.sources(id) on delete set null,
  note             text,
  created_at       timestamptz not null default now(),
  unique (company_id, fiscal_year)
);

-- ───────── AI 調査履歴 ─────────
create table if not exists public.company_research (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  company_id   uuid not null references public.companies(id) on delete cascade,
  kind         text not null default 'full'
               check (kind in ('full','recruitment','financial','news','periodic','discovery')),
  status       text not null default 'running' check (status in ('running','done','failed')),
  model        text,
  summary      text,
  items        jsonb not null default '[]',
  sources      jsonb not null default '[]',
  error        text,
  created_at   timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists company_research_company_idx on public.company_research(company_id, created_at desc);

create table if not exists public.industry_research (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  industry_id text not null references public.industries(id),
  summary     text,
  items       jsonb not null default '[]',
  sources     jsonb not null default '[]',
  model       text,
  created_at  timestamptz not null default now()
);

create table if not exists public.company_relations (
  id                 uuid primary key default gen_random_uuid(),
  owner_id           uuid not null default auth.uid() references auth.users(id) on delete cascade,
  company_id         uuid not null references public.companies(id) on delete cascade,
  related_company_id uuid references public.companies(id) on delete set null,
  related_name       text not null,
  relation_type      text not null
                     check (relation_type in ('competitor','parent','subsidiary','customer','supplier','partner')),
  note               text,
  source_url         text,
  verification       text not null default 'unverified' check (verification in ('unverified','verified')),
  created_at         timestamptz not null default now(),
  unique (company_id, related_name, relation_type)
);

-- ───────── お気に入り・閲覧履歴・メモ ─────────
create table if not exists public.saved_companies (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  company_id     uuid not null references public.companies(id) on delete cascade,
  is_favorite    boolean not null default false,
  interest_level int check (interest_level is null or interest_level between 1 and 5),
  view_count     int not null default 0,
  last_viewed_at timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (owner_id, company_id)
);

create table if not exists public.notes (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  body       text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ───────── 選考管理 ─────────
create table if not exists public.selection_statuses (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  key        text not null,
  label      text not null,
  category   text not null check (category in ('pre','active','offer','closed')),
  sort_order int  not null default 0,
  created_at timestamptz not null default now(),
  unique (owner_id, key)
);

create table if not exists public.applications (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null default auth.uid() references auth.users(id) on delete cascade,
  company_id        uuid not null references public.companies(id) on delete cascade,
  status            text not null default 'interested',
  entry_date        date,
  apply_url         text,
  es_submitted_date date,
  result            text,
  next_action       text,
  next_action_date  date,
  contact_name      text,
  contact_info      text,
  reflection        text,
  priority          int check (priority is null or priority between 1 and 3),
  status_changed_at timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (owner_id, company_id)
);

create table if not exists public.selection_events (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  application_id uuid not null references public.applications(id) on delete cascade,
  company_id     uuid not null references public.companies(id) on delete cascade,
  type           text not null default 'interview'
                 check (type in ('briefing','es','webtest','interview','group_discussion','internship','other')),
  stage          text not null default '',
  scheduled_at   timestamptz,
  location       text,
  result         text not null default 'pending' check (result in ('pending','passed','failed','none')),
  interviewer    text,
  questions      text,
  answers        text,
  reflection     text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists selection_events_app_idx on public.selection_events(application_id);

-- ───────── タスク・カレンダー ─────────
create table if not exists public.tasks (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title      text not null check (length(trim(title)) > 0),
  due_date   date,
  priority   text not null default 'medium' check (priority in ('high','medium','low')),
  done       boolean not null default false,
  done_at    timestamptz,
  company_id uuid references public.companies(id) on delete set null,
  category   text,
  notes      text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tasks_owner_due_idx on public.tasks(owner_id, done, due_date);

create table if not exists public.calendar_events (
  id                 uuid primary key default gen_random_uuid(),
  owner_id           uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title              text not null check (length(trim(title)) > 0),
  type               text not null default 'other'
                     check (type in ('interview','briefing','es_deadline','webtest','ob_visit','internship','research','self_analysis','other')),
  start_at           timestamptz not null,
  end_at             timestamptz,
  all_day            boolean not null default false,
  location           text,
  url                text,
  company_id         uuid references public.companies(id) on delete set null,
  selection_event_id uuid references public.selection_events(id) on delete set null,
  notes              text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check (end_at is null or end_at >= start_at)
);
create index if not exists calendar_events_owner_start_idx on public.calendar_events(owner_id, start_at);

-- ───────── ファイル・比較・通知・設定 ─────────
create table if not exists public.documents (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  company_id     uuid references public.companies(id) on delete cascade,
  application_id uuid references public.applications(id) on delete set null,
  name           text not null,
  kind           text not null default 'other',
  storage_path   text not null,
  mime           text,
  size           bigint,
  created_at     timestamptz not null default now()
);

create table if not exists public.company_comparisons (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null default '比較',
  company_ids uuid[] not null default '{}' check (cardinality(company_ids) <= 5),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  type       text not null default 'system',
  title      text not null,
  body       text,
  company_id uuid references public.companies(id) on delete cascade,
  link       text,
  read       boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_owner_idx on public.notifications(owner_id, read, created_at desc);

create table if not exists public.user_settings (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null default auth.uid() references auth.users(id) on delete cascade,
  graduation_year   int  not null default 2029,
  auto_research     boolean not null default false,
  periodic_research text not null default 'off' check (periodic_research in ('off','daily','weekly')),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (owner_id)
);

-- ───────── updated_at トリガー ─────────
do $$
declare t text;
begin
  foreach t in array array['companies','recruitment','saved_companies','notes','applications',
                           'selection_events','tasks','calendar_events','company_comparisons','user_settings']
  loop
    execute format('drop trigger if exists trg_%1$s_updated on public.%1$I', t);
    execute format('create trigger trg_%1$s_updated before update on public.%1$I
                    for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ───────── Row Level Security ─────────
alter table public.industries enable row level security;
drop policy if exists industries_read on public.industries;
create policy industries_read on public.industries for select to authenticated using (true);

do $$
declare t text;
begin
  foreach t in array array['companies','company_industries','sources','recruitment','company_financials',
                           'company_research','industry_research','company_relations','saved_companies','notes',
                           'selection_statuses','applications','selection_events','tasks','calendar_events',
                           'documents','company_comparisons','notifications','user_settings']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists owner_all on public.%I', t);
    execute format('create policy owner_all on public.%I for all to authenticated
                    using (owner_id = (select auth.uid()))
                    with check (owner_id = (select auth.uid()))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
revoke all on public.industries from anon;
grant select on public.industries to authenticated;

-- ───────── 企業検索 (RLS が適用される security invoker 関数) ─────────
-- 並び順 balanced は「日替わりの決定的シャッフル」。知名度・広告費・規模で順位付けしない。
create or replace function public.search_companies(p jsonb)
returns table (
  company     jsonb,
  industry_ids text[],
  recruitment jsonb,
  financial   jsonb,
  saved       jsonb,
  score       int,
  total       bigint
)
language sql stable security invoker set search_path = public as $$
with params as (
  select
    nullif(trim(p->>'q'), '')                                    as q,
    coalesce((p->>'graduationYear')::int, 2029)                  as gy,
    case when jsonb_typeof(p->'industryIds') = 'array' and jsonb_array_length(p->'industryIds') > 0
         then array(select jsonb_array_elements_text(p->'industryIds')) end as ind,
    case when jsonb_typeof(p->'sizes') = 'array' and jsonb_array_length(p->'sizes') > 0
         then array(select jsonb_array_elements_text(p->'sizes')) end as sizes,
    case when jsonb_typeof(p->'prefectures') = 'array' and jsonb_array_length(p->'prefectures') > 0
         then array(select jsonb_array_elements_text(p->'prefectures')) end as prefs,
    case when jsonb_typeof(p->'recruitmentStatuses') = 'array' and jsonb_array_length(p->'recruitmentStatuses') > 0
         then array(select jsonb_array_elements_text(p->'recruitmentStatuses')) end as rstat,
    nullif(trim(p->>'workLocation'), '')   as wloc,
    nullif(trim(p->>'jobType'), '')        as job,
    (p->>'minStartingSalary')::int         as min_start,
    (p->>'minAverageSalary')::int          as min_avg,
    (p->>'minHolidays')::int               as min_hol,
    nullif(p->>'listing', '')              as listing,
    nullif(p->>'capitalType', '')          as captype,
    nullif(p->>'businessType', '')         as btype,
    coalesce((p->>'hasNewGradRecruitment')::boolean, false) as newgrad,
    coalesce((p->>'excludeSample')::boolean, false)         as nosample,
    coalesce((p->>'onlyUnviewed')::boolean, false)          as unviewed,
    coalesce((p->>'favoritesOnly')::boolean, false)         as favonly,
    case when jsonb_typeof(p->'dataOrigins') = 'array' and jsonb_array_length(p->'dataOrigins') > 0
         then array(select jsonb_array_elements_text(p->'dataOrigins')) end as origins,
    coalesce(nullif(p->>'sort', ''), 'balanced')            as sort,
    least(greatest(coalesce((p->>'limit')::int, 30), 1), 200) as lim,
    greatest(coalesce((p->>'offset')::int, 0), 0)           as off
),
expanded as (
  select array(select i.id from industries i, params
               where i.id = any(params.ind) or i.parent_id = any(params.ind)) as ids
),
rows as (
  select
    c,
    coalesce((select array_agg(ci.industry_id order by ci.is_primary desc)
              from company_industries ci where ci.company_id = c.id), '{}') as ind_ids,
    r, f, s,
    case when params.q is null then 0
         else (case when c.name = params.q then 100
                    when c.name ilike params.q || '%' then 60
                    when c.name ilike '%' || params.q || '%' then 40
                    when coalesce(c.name_kana, '') ilike '%' || params.q || '%' then 30
                    else 0 end)
            + (case when coalesce(c.business_summary, '') ilike '%' || params.q || '%'
                      or coalesce(c.description, '') ilike '%' || params.q || '%' then 10 else 0 end)
            + (case when coalesce(c.industry_label, '') ilike '%' || params.q || '%'
                      or array_to_string(c.tags || c.features, ' ') ilike '%' || params.q || '%' then 5 else 0 end)
    end as sc,
    params.sort as sort
  from companies c
  cross join params
  cross join expanded
  left join lateral (select * from recruitment r where r.company_id = c.id and r.graduation_year = params.gy limit 1) r on true
  left join lateral (select * from company_financials f where f.company_id = c.id
                     order by f.fiscal_year desc limit 1) f on true
  left join lateral (select * from saved_companies s where s.company_id = c.id limit 1) s on true
  where
    (params.q is null or c.name ilike '%' || params.q || '%'
       or coalesce(c.name_kana, '') ilike '%' || params.q || '%'
       or coalesce(c.name_en, '') ilike '%' || params.q || '%'
       or coalesce(c.business_summary, '') ilike '%' || params.q || '%'
       or coalesce(c.description, '') ilike '%' || params.q || '%'
       or coalesce(c.industry_label, '') ilike '%' || params.q || '%'
       or array_to_string(c.tags || c.features, ' ') ilike '%' || params.q || '%')
    and (params.ind is null or exists (select 1 from company_industries ci
                                       where ci.company_id = c.id and ci.industry_id = any(expanded.ids)))
    and (params.sizes is null or c.size_category = any(params.sizes))
    and (params.prefs is null or c.prefecture = any(params.prefs))
    and (params.wloc is null
         or array_to_string(c.work_locations, ' ') ilike '%' || params.wloc || '%'
         or array_to_string(coalesce(r.work_locations, '{}'), ' ') ilike '%' || params.wloc || '%')
    and (params.job is null or array_to_string(coalesce(r.job_types, '{}'), ' ') ilike '%' || params.job || '%')
    and (params.min_start is null or r.starting_salary >= params.min_start)
    and (params.min_avg is null or f.average_salary >= params.min_avg)
    and (params.min_hol is null or r.annual_holidays >= params.min_hol)
    and (params.listing is null
         or (params.listing = 'listed' and c.listing_status in ('prime','standard','growth','listed_other'))
         or (params.listing = 'unlisted' and c.listing_status = 'unlisted'))
    and (params.captype is null or c.capital_type = params.captype)
    and (params.btype is null or c.business_type = params.btype or c.business_type = 'both')
    and (params.rstat is null or coalesce(r.status, 'unknown') = any(params.rstat))
    and (not params.newgrad or r.status in ('open','planned'))
    and (not params.nosample or not c.is_sample)
    and (not params.unviewed or coalesce(s.view_count, 0) = 0)
    and (not params.favonly or coalesce(s.is_favorite, false))
    and (params.origins is null or c.data_origin = any(params.origins))
)
select
  to_jsonb(rows.c) - 'name_key',
  rows.ind_ids,
  to_jsonb(rows.r),
  to_jsonb(rows.f),
  to_jsonb(rows.s),
  rows.sc,
  count(*) over ()
from rows, params
order by
  case when rows.sort = 'relevance' then rows.sc end desc nulls last,
  case when rows.sort = 'name' then (rows.c).name end asc,
  case when rows.sort = 'employees' then (rows.c).employees end desc nulls last,
  case when rows.sort = 'salary' then (rows.r).starting_salary end desc nulls last,
  case when rows.sort = 'updated' then (rows.c).updated_at end desc,
  md5((rows.c).id::text || current_date::text)
limit (select lim from params) offset (select off from params)
$$;

revoke all on function public.search_companies(jsonb) from anon, public;
grant execute on function public.search_companies(jsonb) to authenticated;

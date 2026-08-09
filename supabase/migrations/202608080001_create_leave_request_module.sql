-- ANC Employee Leave Request module
-- REVIEW CHECKPOINT: Do not apply this migration until it has been approved.
--
-- This migration creates only leave-specific objects. Employee foreign-key
-- columns use uuid, matching the confirmed type of public.anc_employees.id.

begin;

create table public.leave_types (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  display_name text not null unique,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint leave_types_code_format check (code ~ '^[a-z][a-z0-9_]*$'),
  constraint leave_types_display_name_not_blank check (btrim(display_name) <> '')
);

insert into public.leave_types (code, display_name, sort_order)
values
  ('annual', 'Annual Leave', 10),
  ('sick', 'Sick Leave', 20),
  ('leave_without_pay', 'Leave Without Pay', 30),
  ('fmla', 'FMLA Leave', 40),
  ('catastrophic', 'Catastrophic Leave', 50),
  ('military', 'Military Leave', 60),
  ('jury_duty', 'Jury Duty', 70),
  ('funeral', 'Funeral Leave', 80);

create table public.leave_requests (
  employee_id uuid not null,
  submitted_supervisor_id uuid not null,
  supervisor_reviewer_id uuid,
  hr_reviewer_id uuid,
  id uuid not null default gen_random_uuid(),
  leave_type_id uuid not null,
  start_date date not null,
  end_date date not null,
  hours numeric(7,2) not null,
  employee_comments text,
  status text not null default 'pending_supervisor_review',
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  supervisor_decision text,
  supervisor_comments text,
  supervisor_reviewed_at timestamptz,
  hr_decision text,
  hr_comments text,
  hr_reviewed_at timestamptz,
  constraint leave_requests_pkey primary key (id),
  constraint leave_requests_employee_fkey
    foreign key (employee_id) references public.anc_employees(id),
  constraint leave_requests_submitted_supervisor_fkey
    foreign key (submitted_supervisor_id) references public.anc_employees(id),
  constraint leave_requests_supervisor_reviewer_fkey
    foreign key (supervisor_reviewer_id) references public.anc_employees(id),
  constraint leave_requests_hr_reviewer_fkey
    foreign key (hr_reviewer_id) references public.anc_employees(id),
  constraint leave_requests_leave_type_fkey
    foreign key (leave_type_id) references public.leave_types(id),
  constraint leave_requests_date_order check (end_date >= start_date),
  constraint leave_requests_hours_positive check (hours > 0 and hours <= 744),
  constraint leave_requests_employee_comments_length
    check (employee_comments is null or char_length(employee_comments) <= 4000),
  constraint leave_requests_supervisor_comments_length
    check (supervisor_comments is null or char_length(supervisor_comments) <= 4000),
  constraint leave_requests_hr_comments_length
    check (hr_comments is null or char_length(hr_comments) <= 4000),
  constraint leave_requests_status_valid check (status in (
    'pending_supervisor_review',
    'pending_hr_review',
    'supervisor_denied',
    'hr_approved',
    'hr_denied',
    'processed'
  )),
  constraint leave_requests_supervisor_decision_valid
    check (supervisor_decision is null or supervisor_decision in ('approved', 'denied')),
  constraint leave_requests_hr_decision_valid
    check (hr_decision is null or hr_decision in ('approved', 'denied'))
);

create table public.leave_request_actions (
  actor_employee_id uuid not null,
  id uuid not null default gen_random_uuid(),
  leave_request_id uuid not null,
  action_type text not null,
  actor_email text not null,
  comments text,
  created_at timestamptz not null default now(),
  constraint leave_request_actions_pkey primary key (id),
  constraint leave_request_actions_request_fkey
    foreign key (leave_request_id) references public.leave_requests(id),
  constraint leave_request_actions_actor_fkey
    foreign key (actor_employee_id) references public.anc_employees(id),
  constraint leave_request_actions_type_valid check (action_type in (
    'submitted',
    'supervisor_approved',
    'supervisor_denied',
    'hr_approved',
    'hr_denied',
    'processed'
  )),
  constraint leave_request_actions_actor_email_not_blank
    check (btrim(actor_email) <> ''),
  constraint leave_request_actions_comments_length
    check (comments is null or char_length(comments) <= 4000)
);

create index leave_requests_employee_submitted_idx
  on public.leave_requests (employee_id, submitted_at desc);
create index leave_requests_supervisor_status_submitted_idx
  on public.leave_requests (submitted_supervisor_id, status, submitted_at desc);
create index leave_requests_status_submitted_idx
  on public.leave_requests (status, submitted_at desc);
create index leave_request_actions_request_created_idx
  on public.leave_request_actions (leave_request_id, created_at, id);
create index leave_types_active_sort_idx
  on public.leave_types (is_active, sort_order, display_name);

create function public.leave_auth_email()
returns text
language sql
stable
security invoker
set search_path = ''
as $$
  select lower(nullif(btrim(coalesce(auth.jwt() ->> 'email', '')), ''));
$$;

create function public.leave_is_hr_reviewer()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.anc_employees as employee
    where lower(employee.email) = public.leave_auth_email()
      and employee.is_active = true
      and lower(employee.role_level::text) = 'hr_admin'
  );
$$;

create function public.leave_can_view_request(p_request_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.leave_requests as request
    join public.anc_employees as employee
      on employee.is_active = true
     and lower(employee.email) = public.leave_auth_email()
    where request.id = p_request_id
      and (
        request.employee_id = employee.id
        or request.submitted_supervisor_id = employee.id
        or (
          lower(employee.role_level::text) = 'hr_admin'
          and request.status in ('pending_hr_review', 'hr_approved', 'hr_denied', 'processed')
        )
      )
  );
$$;

create function public.leave_can_supervisor_review(p_request_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.leave_requests as request
    join public.anc_employees as employee
      on employee.id = request.submitted_supervisor_id
     and employee.is_active = true
     and lower(employee.email) = public.leave_auth_email()
    where request.id = p_request_id
      and request.status = 'pending_supervisor_review'
  );
$$;

create function public.leave_set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger leave_requests_set_updated_at
before update on public.leave_requests
for each row execute function public.leave_set_updated_at();

create function public.leave_prevent_request_identity_change()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.employee_id is distinct from old.employee_id
     or new.submitted_supervisor_id is distinct from old.submitted_supervisor_id
     or new.submitted_at is distinct from old.submitted_at then
    raise exception 'Leave request identity and original supervisor assignment are immutable.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger leave_requests_protect_identity
before update on public.leave_requests
for each row execute function public.leave_prevent_request_identity_change();

create function public.submit_leave_request(
  p_leave_type_id uuid,
  p_start_date date,
  p_end_date date,
  p_hours numeric,
  p_employee_comments text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request_id uuid;
  v_employee_count integer;
begin
  if public.leave_auth_email() is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;

  select count(*) into v_employee_count
  from public.anc_employees as employee
  where lower(employee.email) = public.leave_auth_email()
    and employee.is_active = true;

  if v_employee_count <> 1 then
    raise exception 'Your account could not be matched to exactly one active employee record.'
      using errcode = '42501';
  end if;

  if p_start_date is null or p_end_date is null or p_end_date < p_start_date then
    raise exception 'End date must be on or after start date.' using errcode = '22007';
  end if;

  if p_hours is null or p_hours <= 0 or p_hours > 744 then
    raise exception 'Leave hours must be greater than zero and no more than 744.'
      using errcode = '22003';
  end if;

  if p_employee_comments is not null and char_length(p_employee_comments) > 4000 then
    raise exception 'Employee comments cannot exceed 4000 characters.'
      using errcode = '22001';
  end if;

  if not exists (
    select 1 from public.leave_types
    where id = p_leave_type_id and is_active = true
  ) then
    raise exception 'The selected leave type is unavailable.' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.anc_employees as employee
    join public.anc_employees as supervisor
      on supervisor.id = employee.supervisor_id
     and supervisor.is_active = true
    where lower(employee.email) = public.leave_auth_email()
      and employee.is_active = true
  ) then
    raise exception 'Your active employee record does not have an active assigned supervisor.'
      using errcode = '23503';
  end if;

  insert into public.leave_requests (
    employee_id,
    submitted_supervisor_id,
    leave_type_id,
    start_date,
    end_date,
    hours,
    employee_comments
  )
  select
    employee.id,
    employee.supervisor_id,
    p_leave_type_id,
    p_start_date,
    p_end_date,
    p_hours,
    nullif(btrim(p_employee_comments), '')
  from public.anc_employees as employee
  where lower(employee.email) = public.leave_auth_email()
    and employee.is_active = true
  returning id into v_request_id;

  insert into public.leave_request_actions (
    actor_employee_id,
    leave_request_id,
    action_type,
    actor_email,
    comments
  )
  select
    employee.id,
    v_request_id,
    'submitted',
    employee.email,
    nullif(btrim(p_employee_comments), '')
  from public.anc_employees as employee
  where lower(employee.email) = public.leave_auth_email()
    and employee.is_active = true;

  return v_request_id;
end;
$$;

create function public.review_leave_request_as_supervisor(
  p_request_id uuid,
  p_decision text,
  p_comments text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_action_type text;
  v_next_status text;
  v_rows_updated integer;
begin
  if p_decision is null or lower(p_decision) not in ('approved', 'denied') then
    raise exception 'Supervisor decision must be approved or denied.' using errcode = '22023';
  end if;
  if p_comments is not null and char_length(p_comments) > 4000 then
    raise exception 'Supervisor comments cannot exceed 4000 characters.' using errcode = '22001';
  end if;
  if not public.leave_can_supervisor_review(p_request_id) then
    raise exception 'This request is not available for your supervisor review.'
      using errcode = '42501';
  end if;

  v_action_type := case lower(p_decision)
    when 'approved' then 'supervisor_approved'
    else 'supervisor_denied'
  end;
  v_next_status := case lower(p_decision)
    when 'approved' then 'pending_hr_review'
    else 'supervisor_denied'
  end;

  update public.leave_requests as request
  set status = v_next_status,
      supervisor_decision = lower(p_decision),
      supervisor_comments = nullif(btrim(p_comments), ''),
      supervisor_reviewer_id = employee.id,
      supervisor_reviewed_at = now()
  from public.anc_employees as employee
  where request.id = p_request_id
    and request.status = 'pending_supervisor_review'
    and request.submitted_supervisor_id = employee.id
    and employee.is_active = true
    and lower(employee.email) = public.leave_auth_email();

  get diagnostics v_rows_updated = row_count;
  if v_rows_updated <> 1 then
    raise exception 'The request changed before it could be reviewed.' using errcode = '40001';
  end if;

  insert into public.leave_request_actions (
    actor_employee_id, leave_request_id, action_type, actor_email, comments
  )
  select employee.id, p_request_id, v_action_type, employee.email, nullif(btrim(p_comments), '')
  from public.anc_employees as employee
  where employee.is_active = true
    and lower(employee.email) = public.leave_auth_email();
end;
$$;

create function public.review_leave_request_as_hr(
  p_request_id uuid,
  p_action text,
  p_comments text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_action text := lower(p_action);
  v_required_status text;
  v_next_status text;
  v_hr_decision text;
  v_rows_updated integer;
begin
  if v_action is null or v_action not in ('approved', 'denied', 'processed') then
    raise exception 'HR action must be approved, denied, or processed.' using errcode = '22023';
  end if;
  if p_comments is not null and char_length(p_comments) > 4000 then
    raise exception 'HR comments cannot exceed 4000 characters.' using errcode = '22001';
  end if;
  if not public.leave_is_hr_reviewer() then
    raise exception 'HR authorization is required.' using errcode = '42501';
  end if;

  if v_action = 'processed' then
    v_required_status := 'hr_approved';
    v_next_status := 'processed';
    v_hr_decision := 'approved';
  else
    v_required_status := 'pending_hr_review';
    v_next_status := case v_action when 'approved' then 'hr_approved' else 'hr_denied' end;
    v_hr_decision := v_action;
  end if;

  update public.leave_requests as request
  set status = v_next_status,
      hr_decision = v_hr_decision,
      hr_comments = case
        when v_action = 'processed' and nullif(btrim(p_comments), '') is null then request.hr_comments
        else nullif(btrim(p_comments), '')
      end,
      hr_reviewer_id = employee.id,
      hr_reviewed_at = now()
  from public.anc_employees as employee
  where request.id = p_request_id
    and request.status = v_required_status
    and employee.is_active = true
    and lower(employee.role_level::text) = 'hr_admin'
    and lower(employee.email) = public.leave_auth_email();

  get diagnostics v_rows_updated = row_count;
  if v_rows_updated <> 1 then
    raise exception 'This request is not eligible for the requested HR action.'
      using errcode = '42501';
  end if;

  insert into public.leave_request_actions (
    actor_employee_id, leave_request_id, action_type, actor_email, comments
  )
  select
    employee.id,
    p_request_id,
    case v_action when 'processed' then 'processed' else 'hr_' || v_action end,
    employee.email,
    nullif(btrim(p_comments), '')
  from public.anc_employees as employee
  where employee.is_active = true
    and lower(employee.role_level::text) = 'hr_admin'
    and lower(employee.email) = public.leave_auth_email();
end;
$$;

alter table public.leave_types enable row level security;
alter table public.leave_requests enable row level security;
alter table public.leave_request_actions enable row level security;

create policy leave_types_authenticated_read
on public.leave_types
for select
to authenticated
using (true);

create policy leave_requests_employee_read_own
on public.leave_requests
for select
to authenticated
using (exists (
  select 1
  from public.anc_employees as employee
  where employee.id = leave_requests.employee_id
    and employee.is_active = true
    and lower(employee.email) = public.leave_auth_email()
));

create policy leave_requests_supervisor_read_assigned
on public.leave_requests
for select
to authenticated
using (exists (
  select 1
  from public.anc_employees as supervisor
  where supervisor.id = leave_requests.submitted_supervisor_id
    and supervisor.is_active = true
    and lower(supervisor.email) = public.leave_auth_email()
));

create policy leave_requests_hr_read_eligible
on public.leave_requests
for select
to authenticated
using (
  status in ('pending_hr_review', 'hr_approved', 'hr_denied', 'processed')
  and public.leave_is_hr_reviewer()
);

create policy leave_request_actions_authorized_read
on public.leave_request_actions
for select
to authenticated
using (public.leave_can_view_request(leave_request_id));

-- Mutations are intentionally RPC-only. There are no INSERT/UPDATE/DELETE RLS
-- policies for authenticated users, so browser-supplied employee, supervisor,
-- role, reviewer, status, and action values cannot be written directly.
revoke all on public.leave_types from anon, authenticated;
revoke all on public.leave_requests from anon, authenticated;
revoke all on public.leave_request_actions from anon, authenticated;

grant select on public.leave_types to authenticated;
grant select on public.leave_requests to authenticated;
grant select on public.leave_request_actions to authenticated;

revoke all on function public.leave_auth_email() from public;
revoke all on function public.leave_is_hr_reviewer() from public;
revoke all on function public.leave_can_view_request(uuid) from public;
revoke all on function public.leave_can_supervisor_review(uuid) from public;
revoke all on function public.submit_leave_request(uuid, date, date, numeric, text) from public;
revoke all on function public.review_leave_request_as_supervisor(uuid, text, text) from public;
revoke all on function public.review_leave_request_as_hr(uuid, text, text) from public;

grant execute on function public.leave_auth_email() to authenticated;
grant execute on function public.leave_is_hr_reviewer() to authenticated;
grant execute on function public.leave_can_view_request(uuid) to authenticated;
grant execute on function public.leave_can_supervisor_review(uuid) to authenticated;
grant execute on function public.submit_leave_request(uuid, date, date, numeric, text) to authenticated;
grant execute on function public.review_leave_request_as_supervisor(uuid, text, text) to authenticated;
grant execute on function public.review_leave_request_as_hr(uuid, text, text) to authenticated;

comment on table public.leave_types is
  'Maintainable catalog of employee leave types displayed by the Leave Request module.';
comment on table public.leave_requests is
  'Employee leave requests with immutable employee and submission-time supervisor assignments.';
comment on table public.leave_request_actions is
  'Append-only audit history for leave request workflow actions.';
comment on column public.leave_requests.submitted_supervisor_id is
  'Supervisor assigned from anc_employees.supervisor_id at submission; immutable thereafter.';

commit;

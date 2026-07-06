import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type EmployeePayload = {
  full_name: string;
  email: string;
  title: string | null;
  role_level: string;
  supervisor_id: string | null;
  is_active: boolean;
};

type EmployeeRelationship = {
  id: string;
  supervisor_id: string | null;
};

const EMPLOYEE_SELECT = `
  id,
  full_name,
  email,
  title,
  role_level,
  supervisor_id,
  is_active,
  supervisor:supervisor_id (
    full_name
  )
`;

async function requireHrAccess() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { ok: false, error: "Unauthorized" },
        { status: 401 }
      ),
    };
  }

  const { data: isHr } = await supabase.rpc("is_hr_or_president", {
    user_email: user.email,
  });

  if (!isHr) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { ok: false, error: "Access denied." },
        { status: 403 }
      ),
    };
  }

  return { ok: true as const };
}

function normalizePayload(value: EmployeePayload) {
  return {
    full_name: value.full_name.trim(),
    email: value.email.trim().toLowerCase(),
    title: value.title?.trim() || null,
    role_level: value.role_level,
    supervisor_id: value.supervisor_id || null,
    is_active: value.is_active,
  };
}

function wouldCreateSupervisorCycle(
  employeeId: string,
  supervisorId: string,
  employees: EmployeeRelationship[]
) {
  const supervisorByEmployeeId = new Map(
    employees.map((employee) => [employee.id, employee.supervisor_id])
  );

  let currentSupervisorId: string | null = supervisorId;

  while (currentSupervisorId) {
    if (currentSupervisorId === employeeId) {
      return true;
    }

    currentSupervisorId = supervisorByEmployeeId.get(currentSupervisorId) || null;
  }

  return false;
}

async function validateSupervisorAssignment(
  employeeId: string,
  supervisorId: string | null
) {
  if (!supervisorId) return null;

  if (employeeId === supervisorId) {
    return "An employee cannot be their own supervisor.";
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("anc_employees")
    .select("id, supervisor_id");

  if (error) {
    return error.message;
  }

  if (
    wouldCreateSupervisorCycle(
      employeeId,
      supervisorId,
      (data || []) as EmployeeRelationship[]
    )
  ) {
    return "This supervisor assignment would create a circular reporting line.";
  }

  return null;
}

export async function POST(request: Request) {
  const access = await requireHrAccess();

  if (!access.ok) {
    return access.response;
  }

  const body = (await request.json()) as { employee: EmployeePayload };
  const payload = normalizePayload(body.employee);
  const admin = createAdminClient();

  const { data, error } = await admin
    .from("anc_employees")
    .insert(payload)
    .select(EMPLOYEE_SELECT)
    .single();

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 400 }
    );
  }

  return NextResponse.json({ ok: true, employee: data });
}

export async function PUT(request: Request) {
  const access = await requireHrAccess();

  if (!access.ok) {
    return access.response;
  }

  const body = (await request.json()) as {
    id: string;
    employee: EmployeePayload;
  };

  if (!body.id) {
    return NextResponse.json(
      { ok: false, error: "Missing employee id." },
      { status: 400 }
    );
  }

  const payload = normalizePayload(body.employee);
  const validationError = await validateSupervisorAssignment(
    body.id,
    payload.supervisor_id
  );

  if (validationError) {
    return NextResponse.json(
      { ok: false, error: validationError },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("anc_employees")
    .update(payload)
    .eq("id", body.id)
    .select(EMPLOYEE_SELECT)
    .single();

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 400 }
    );
  }

  return NextResponse.json({ ok: true, employee: data });
}

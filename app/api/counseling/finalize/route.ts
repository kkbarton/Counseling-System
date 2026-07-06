import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

type FinalizePayload = {
  draftId: string;
  pdfBase64: string;
  fileName: string;
  recipients: string[];
  employeeName: string;
};

type DraftData = {
  immediateSupervisorEmail?: string;
  supervisorChain?: {
    email?: string;
    role_level?: string;
  }[];
};

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function normalizeEmail(value?: string | null) {
  return String(value || "").trim().toLowerCase();
}

function normalizeRole(value?: string | null) {
  return String(value || "").trim().toLowerCase();
}

function filterPresidentRecipients(recipients: string[], draftData: DraftData) {
  const supervisorChain = draftData.supervisorChain || [];
  const immediateSupervisor = supervisorChain[0] || null;
  const directPresidentEmail =
    normalizeRole(immediateSupervisor?.role_level) === "president"
      ? normalizeEmail(immediateSupervisor?.email)
      : "";

  const presidentEmails = new Set(
    supervisorChain
      .filter((person) => normalizeRole(person.role_level) === "president")
      .map((person) => normalizeEmail(person.email))
      .filter(Boolean)
  );

  return recipients.filter((recipient) => {
    const email = normalizeEmail(recipient);

    if (!email) return false;
    if (!presidentEmails.has(email)) return true;

    return email === directPresidentEmail;
  });
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user?.email) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = (await request.json()) as FinalizePayload;

    if (!body.draftId || !body.pdfBase64 || !body.recipients?.length) {
      return NextResponse.json(
        { ok: false, error: "Missing finalize payload." },
        { status: 400 }
      );
    }

    const { data: draft, error: draftError } = await supabase
      .from("counseling_drafts")
      .select("id, employee_id, draft_data")
      .eq("id", body.draftId)
      .single();

    if (draftError || !draft) {
      return NextResponse.json(
        { ok: false, error: "Draft not found." },
        { status: 404 }
      );
    }

    const { data: allowed } = await supabase.rpc(
      "user_is_in_employee_chain",
      {
        current_user_email: user.email,
        target_employee_id: draft.employee_id,
      }
    );

    const { data: isHr } = await supabase.rpc(
      "is_hr_or_president",
      {
        user_email: user.email,
      }
    );

    if (!allowed && !isHr) {
      return NextResponse.json(
        { ok: false, error: "Access denied." },
        { status: 403 }
      );
    }

    if (!process.env.RESEND_API_KEY) {
      return NextResponse.json(
        {
          ok: false,
          error: "Missing RESEND_API_KEY environment variable.",
        },
        { status: 500 }
      );
    }

    const draftData = (draft.draft_data || {}) as DraftData;
    const recipients = Array.from(
      new Set(filterPresidentRecipients(body.recipients, draftData))
    );

    if (!recipients.length) {
      return NextResponse.json(
        {
          ok: false,
          error: "No valid email recipients were found.",
        },
        { status: 400 }
      );
    }

    const employeeName = escapeHtml(body.employeeName || "the employee");
    const fromEmail =
      process.env.COUNSELING_FROM_EMAIL ||
      process.env.COUNSELING_FORM_EMAIL ||
      process.env.counseling_form_email ||
      "ANC Counseling <onboarding@resend.dev>";

    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: recipients,
        subject: `Employee Counseling Documentation - ${body.employeeName}`,
        html: `
          <p>Please see the attached employee counseling documentation for ${employeeName}.</p>
          <p>This counseling has been finalized and delivered through the ANC Counseling System.</p>
        `,
        attachments: [
          {
            filename:
              body.fileName ||
              `${body.employeeName}-Counseling.pdf`,
            content: body.pdfBase64,
          },
        ],
      }),
    });

    const emailResult = await emailResponse.json();

    if (!emailResponse.ok) {
      throw new Error(
        emailResult?.message ||
          emailResult?.error ||
          "Resend could not deliver the counseling email."
      );
    }

    const { error: deleteError } = await supabase
      .from("counseling_drafts")
      .delete()
      .eq("id", body.draftId);

    if (deleteError) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Email was sent, but the draft could not be deleted. Please contact HR.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      emailId: emailResult.id,
    });
  } catch (error) {
    console.error("Finalize counseling error:", error);

    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "Unexpected error while finalizing counseling.",
      },
      { status: 500 }
    );
  }
}

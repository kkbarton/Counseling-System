import Link from "next/link";
import type { EmployeeSummary } from "@/lib/leave/types";

type NavigationPermissions = {
  canAccessCounseling: boolean;
  canReviewAsSupervisor: boolean;
  canReviewAsHr: boolean;
};

export default function LeaveNav({ employee, permissions }: { employee: EmployeeSummary; permissions: NavigationPermissions }) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div>
          <Link href="/leave" className="text-lg font-semibold text-slate-950">ANC Employee System</Link>
          <p className="text-xs text-slate-500">Signed in as {employee.full_name}</p>
        </div>
        <nav aria-label="Employee modules" className="flex flex-wrap items-center gap-1 text-sm">
          {permissions.canAccessCounseling ? <Link className="rounded-lg px-3 py-2 text-slate-700 hover:bg-slate-100" href="/counseling">Counseling</Link> : null}
          <Link className="rounded-lg bg-red-50 px-3 py-2 font-medium text-red-800" href="/leave">My Leave</Link>
          {permissions.canReviewAsSupervisor ? <Link className="rounded-lg px-3 py-2 text-slate-700 hover:bg-slate-100" href="/leave/supervisor">Supervisor Review</Link> : null}
          {permissions.canReviewAsHr ? <Link className="rounded-lg px-3 py-2 text-slate-700 hover:bg-slate-100" href="/leave/hr">HR Review</Link> : null}
        </nav>
      </div>
    </header>
  );
}

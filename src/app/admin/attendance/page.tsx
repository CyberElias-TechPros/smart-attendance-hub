"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Suspense, useMemo } from "react";
import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Eye,
  Percent,
  Printer,
  UserCheck,
  UserX,
} from "lucide-react";

import { HealthBadge, PageHeader, StatCard } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { FilterBar } from "@/components/reports/FilterBar";
import { RouteTransition } from "@/components/RouteTransition";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { buildUrl, useSearchRecord } from "@/lib/navigation";
import { deptsQO, facultiesQO, sessionRegisterQO, usersQO } from "@/lib/queries";
import { cleanFilters, filtersToQuery, normaliseFilters } from "@/lib/report-filters";
import type { ReportFilters } from "@/lib/types";
import { useSiteSettings } from "@/lib/useSiteSettings";

export default function AdminAttendancePage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <AdminAttendanceContent />
    </Suspense>
  );
}

function AdminAttendanceContent() {
  const rawSearch = useSearchRecord();
  const filters = useMemo<ReportFilters>(() => normaliseFilters(rawSearch), [rawSearch]);
  const router = useRouter();
  const { data: settings } = useSiteSettings();

  const registerQ = useQuery(sessionRegisterQO(filters));
  const facultiesQ = useQuery(facultiesQO);
  const deptsQ = useQuery(deptsQO);
  const lecturersQ = useQuery(usersQO("lecturer"));

  const pageData = registerQ.data;
  const threshold = pageData?.meta.threshold ?? settings?.atRiskThreshold ?? 75;

  const patch = (next: Partial<ReportFilters>) =>
    router.push(
      buildUrl(
        "/admin/attendance",
        cleanFilters({ ...filters, ...next }) as Record<string, unknown>,
      ),
    );

  const reset = () => router.push("/admin/attendance");

  const openPrint = () => {
    const query = filtersToQuery(filters);
    window.open(`/print${query ? `?${query}` : ""}`, "_blank", "noopener,noreferrer");
  };

  const items = pageData?.items ?? [];
  const totals = pageData?.totals;
  const currentPage = pageData?.page ?? filters.page ?? 1;
  const pageSize = pageData?.pageSize ?? filters.pageSize ?? 25;
  const totalPages = Math.max(1, Math.ceil((pageData?.total ?? 0) / pageSize));

  return (
    <RouteTransition>
      <PageHeader
        title="Attendance Register"
        subtitle="Institution-wide ledger of every held lecture, roll-call tally, and attendance rate."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={openPrint}>
              <Printer className="mr-2 h-4 w-4" /> Print preview
            </Button>
            <Button variant="outline" asChild>
              <Link href="/admin/audit">Audit trail</Link>
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Lectures Held"
          value={totals ? totals.lectures.toLocaleString() : "—"}
          icon={CalendarCheck}
          hint="Matching active filters"
        />
        <StatCard
          label="Weighted Attendance"
          value={totals?.rate != null ? `${totals.rate}%` : "—"}
          icon={Percent}
          hint={`Target ≥ ${threshold}%`}
        />
        <StatCard
          label="Present + Late"
          value={totals ? totals.attended.toLocaleString() : "—"}
          icon={UserCheck}
          hint={
            totals
              ? `${totals.present.toLocaleString()} present · ${totals.late.toLocaleString()} late`
              : undefined
          }
        />
        <StatCard
          label="Absences"
          value={totals ? totals.absent.toLocaleString() : "—"}
          icon={UserX}
          hint={totals ? `${totals.excused.toLocaleString()} excused` : undefined}
        />
      </div>

      <FilterBar
        className="mt-6"
        filters={filters}
        onChange={(next) => patch({ ...next, page: 1 })}
        onReset={reset}
        faculties={facultiesQ.data}
        departments={deptsQ.data}
        lecturers={lecturersQ.data}
        period={{
          semesterName: pageData?.meta.period.semester?.name,
          finalized: Boolean(pageData?.meta.period.semester?.finalizedAt),
        }}
        resultCount={pageData?.total}
      />

      {registerQ.isLoading && !pageData ? (
        <Skeleton className="mt-6 h-96 w-full rounded-2xl" />
      ) : items.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={<ClipboardCheck className="h-7 w-7" />}
            title="No lectures match these filters"
            description="Adjust the filter bar above or wait for lecturers to run attendance sessions."
          />
        </div>
      ) : (
        <div className="mt-6 overflow-hidden rounded-2xl border border-border/70 bg-card shadow-elegant">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date &amp; Time</TableHead>
                <TableHead>Course</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Lecturer</TableHead>
                <TableHead className="text-right">Expected</TableHead>
                <TableHead className="text-right">Present</TableHead>
                <TableHead className="text-right">Late</TableHead>
                <TableHead className="text-right">Absent</TableHead>
                <TableHead className="text-right">Rate</TableHead>
                <TableHead className="text-right">Roll Call</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((row) => (
                <TableRow key={row.sessionId}>
                  <TableCell className="whitespace-nowrap text-xs">
                    <div className="font-medium text-foreground">
                      {new Date(row.startedAt).toLocaleDateString(undefined, {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </div>
                    <div className="text-muted-foreground">
                      {new Date(row.startedAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                      {!row.endedAt && (
                        <Badge variant="secondary" className="ml-1.5 text-[10px] text-success">
                          LIVE
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="font-mono text-xs font-semibold">{row.courseCode}</div>
                    <div className="max-w-[220px] truncate text-xs text-muted-foreground">
                      {row.topic || row.courseTitle}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {row.departmentCode ?? row.departmentName ?? "—"}
                  </TableCell>
                  <TableCell className="text-xs">{row.lecturerName ?? "—"}</TableCell>
                  <TableCell className="text-right font-mono text-xs">{row.expected}</TableCell>
                  <TableCell className="text-right font-mono text-xs text-success">
                    {row.present}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs text-warning">
                    {row.late}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs text-destructive">
                    {row.absent}
                  </TableCell>
                  <TableCell className="text-right">
                    <HealthBadge
                      health={row.health ?? null}
                      rate={row.rate}
                      threshold={threshold}
                    />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" asChild>
                      <Link
                        href={buildUrl(`/admin/courses/${row.courseId}`, {
                          session: row.sessionId,
                          tab: "lectures",
                        })}
                      >
                        <Eye className="mr-1.5 h-3.5 w-3.5" /> Inspect
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 px-4 py-3 text-xs text-muted-foreground">
            <span>
              Page {currentPage} of {totalPages} · {pageData?.total.toLocaleString() ?? 0} lecture
              {pageData?.total === 1 ? "" : "s"}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage <= 1}
                onClick={() => patch({ page: currentPage - 1 })}
              >
                <ChevronLeft className="mr-1 h-3.5 w-3.5" /> Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage >= totalPages}
                onClick={() => patch({ page: currentPage + 1 })}
              >
                Next <ChevronRight className="ml-1 h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </RouteTransition>
  );
}

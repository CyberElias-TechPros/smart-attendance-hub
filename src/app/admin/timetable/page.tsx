"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CalendarRange,
  Clock,
  MapPin,
  Pause,
  Play,
  Trash2,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";

import { PageHeader, StatCard } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { RouteTransition } from "@/components/RouteTransition";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { schedules as schedulesApi } from "@/lib/api";
import { coursesQO, deptsQO, schedulesQO, usersQO } from "@/lib/queries";
import {
  clashesByEntry,
  contactMinutes,
  DAY_NAMES,
  expandSchedule,
  findClashes,
  formatDuration,
  formatMinute,
} from "@/lib/timetable";
import { cn } from "@/lib/utils";

const ALL = "__all__";
const LONG_DAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export default function AdminTimetablePage() {
  const qc = useQueryClient();
  const [deptFilter, setDeptFilter] = useState(ALL);
  const [lecturerFilter, setLecturerFilter] = useState(ALL);
  const [showPaused, setShowPaused] = useState(false);

  const schedulesQ = useQuery(schedulesQO);
  const coursesQ = useQuery(coursesQO);
  const deptsQ = useQuery(deptsQO);
  const lecturersQ = useQuery(usersQO("lecturer"));

  const coursesById = useMemo(
    () => new Map((coursesQ.data ?? []).map((c) => [c.id, c])),
    [coursesQ.data],
  );
  const deptsById = useMemo(
    () => new Map((deptsQ.data ?? []).map((d) => [d.id, d])),
    [deptsQ.data],
  );
  const lecturersById = useMemo(
    () => new Map((lecturersQ.data ?? []).map((l) => [l.id, l])),
    [lecturersQ.data],
  );

  const filteredSchedules = useMemo(() => {
    const list = schedulesQ.data ?? [];
    return list.filter((s) => {
      if (!showPaused && !s.enabled) return false;
      const course = coursesById.get(s.courseId);
      if (deptFilter !== ALL && course?.departmentId !== deptFilter) return false;
      if (lecturerFilter !== ALL && s.lecturerId !== lecturerFilter) return false;
      return true;
    });
  }, [schedulesQ.data, showPaused, coursesById, deptFilter, lecturerFilter]);

  const entries = useMemo(
    () =>
      filteredSchedules
        .flatMap((s) => {
          const course = coursesById.get(s.courseId);
          const lecturer = lecturersById.get(s.lecturerId);
          return expandSchedule(s, {
            courseCode: course?.code ?? s.courseId,
            courseTitle: course?.title ?? "Course",
            lecturerName: lecturer?.name,
          });
        })
        .sort((a, b) => a.day - b.day || a.startMinute - b.startMinute),
    [filteredSchedules, coursesById, lecturersById],
  );

  const clashes = useMemo(() => findClashes(entries), [entries]);
  const entryClashMap = useMemo(() => clashesByEntry(clashes), [clashes]);
  const weeklyMinutes = useMemo(() => contactMinutes(entries), [entries]);

  const toggleMutation = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      schedulesApi.setEnabled(id, enabled),
    onSuccess: () => {
      toast.success("Schedule updated");
      void qc.invalidateQueries({ queryKey: ["schedules"] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Could not update schedule");
    },
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => schedulesApi.remove(id),
    onSuccess: () => {
      toast.success("Schedule removed");
      void qc.invalidateQueries({ queryKey: ["schedules"] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Could not delete schedule");
    },
  });

  const activeSeriesCount = (schedulesQ.data ?? []).filter((s) => s.enabled).length;
  const distinctRooms = new Set((schedulesQ.data ?? []).map((s) => s.room?.trim()).filter(Boolean))
    .size;

  return (
    <RouteTransition>
      <PageHeader
        title="Timetable"
        subtitle="Institution-wide weekly lecture schedule and room / lecturer clash detection."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={showPaused ? "secondary" : "outline"}
              size="sm"
              onClick={() => setShowPaused((v) => !v)}
            >
              {showPaused ? "Showing paused" : "Show paused series"}
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/admin/courses">All Courses</Link>
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active Series" value={activeSeriesCount} icon={CalendarRange} />
        <StatCard
          label="Contact Time / Week"
          value={weeklyMinutes ? formatDuration(weeklyMinutes) : "0 m"}
          icon={Clock}
          hint={`${entries.length} weekly slot${entries.length === 1 ? "" : "s"}`}
        />
        <StatCard label="Venues / Rooms" value={distinctRooms} icon={MapPin} />
        <StatCard
          label="Detected Clashes"
          value={clashes.length}
          icon={AlertTriangle}
          hint={clashes.length > 0 ? "Room or lecturer overlap" : "No double-bookings"}
        />
      </div>

      {/* Filter bar */}
      <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-border/70 bg-card p-4 shadow-elegant">
        <div className="w-56">
          <Select value={deptFilter} onValueChange={setDeptFilter}>
            <SelectTrigger>
              <SelectValue placeholder="All departments" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All departments</SelectItem>
              {(deptsQ.data ?? []).map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.code} — {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="w-56">
          <Select value={lecturerFilter} onValueChange={setLecturerFilter}>
            <SelectTrigger>
              <SelectValue placeholder="All lecturers" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All lecturers</SelectItem>
              {(lecturersQ.data ?? []).map((l) => (
                <SelectItem key={l.id} value={l.id}>
                  {l.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {(deptFilter !== ALL || lecturerFilter !== ALL) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setDeptFilter(ALL);
              setLecturerFilter(ALL);
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      {/* Clash warnings */}
      {clashes.length > 0 && (
        <Card className="mt-6 border-destructive/40 bg-destructive/5">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base text-destructive">
              <AlertTriangle className="h-4 w-4" />
              {clashes.length} Timetable Clash{clashes.length === 1 ? "" : "es"} Detected
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {clashes.map((clash, idx) => {
              const dayName = LONG_DAY_NAMES[clash.a.day - 1] ?? DAY_NAMES[clash.a.day - 1];
              return (
                <div
                  key={`${clash.a.id}-${clash.b.id}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/20 bg-background/80 px-4 py-2.5"
                >
                  <div>
                    <Badge variant="destructive" className="mr-2 uppercase">
                      {clash.reason} clash
                    </Badge>
                    <span className="font-medium">{dayName}:</span>{" "}
                    <span className="font-mono font-semibold">{clash.a.courseCode}</span> (
                    {formatMinute(clash.a.startMinute)}–{formatMinute(clash.a.endMinute)}) overlaps{" "}
                    <span className="font-mono font-semibold">{clash.b.courseCode}</span> (
                    {formatMinute(clash.b.startMinute)}–{formatMinute(clash.b.endMinute)})
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {clash.reason.includes("room") && clash.a.room
                      ? `Venue: ${clash.a.room}`
                      : clash.a.lecturerName
                        ? `Lecturer: ${clash.a.lecturerName}`
                        : ""}
                  </span>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Weekly grid */}
      {schedulesQ.isLoading ? (
        <Skeleton className="mt-6 h-96 w-full rounded-2xl" />
      ) : entries.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={<CalendarRange className="h-7 w-7" />}
            title="No scheduled lectures match this view"
            description="Lecturers can configure recurring lecture schedules on each course page, and they automatically materialize live attendance sessions."
          />
        </div>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-7">
          {DAY_NAMES.map((shortLabel, idx) => {
            const day = idx + 1;
            const longLabel = LONG_DAY_NAMES[idx] ?? shortLabel;
            const dayEntries = entries.filter((e) => e.day === day);
            return (
              <Card key={day} className="flex flex-col border-border/70 shadow-elegant">
                <CardHeader className="border-b border-border/60 py-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-semibold">{longLabel}</CardTitle>
                    <Badge variant="secondary" className="font-mono text-[11px]">
                      {dayEntries.length}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="flex-1 space-y-2.5 p-3">
                  {dayEntries.length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted-foreground">No classes</p>
                  ) : (
                    dayEntries.map((entry) => {
                      const course = coursesById.get(entry.courseId);
                      const dept = course?.departmentId ? deptsById.get(course.departmentId) : null;
                      const hasClash = entryClashMap.has(entry.id);
                      return (
                        <div
                          key={entry.id}
                          className={cn(
                            "rounded-xl border p-3 text-xs transition",
                            hasClash
                              ? "border-destructive/50 bg-destructive/5"
                              : entry.enabled
                                ? "border-border/70 bg-card hover:border-primary/40"
                                : "border-dashed border-border/60 bg-muted/30 opacity-70",
                          )}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono font-semibold text-primary">
                              {formatMinute(entry.startMinute)}–{formatMinute(entry.endMinute)}
                            </span>
                            {!entry.enabled && (
                              <Badge variant="outline" className="text-[10px]">
                                Paused
                              </Badge>
                            )}
                          </div>
                          <Link
                            href={`/admin/courses/${entry.courseId}`}
                            className="mt-1.5 block font-display text-sm font-semibold hover:underline"
                          >
                            {entry.courseCode}
                          </Link>
                          <div className="truncate text-muted-foreground">
                            {entry.topic || entry.courseTitle}
                          </div>
                          <div className="mt-2 space-y-1 border-t border-border/50 pt-2 text-[11px] text-muted-foreground">
                            {entry.lecturerName && (
                              <div className="flex items-center gap-1 truncate">
                                <UserCheck className="h-3 w-3 shrink-0" />
                                <span className="truncate">{entry.lecturerName}</span>
                              </div>
                            )}
                            {dept && (
                              <div className="flex items-center gap-1 truncate">
                                <BookOpen className="h-3 w-3 shrink-0" />
                                <span className="truncate">{dept.code}</span>
                              </div>
                            )}
                            {entry.room && (
                              <div className="flex items-center gap-1 truncate">
                                <MapPin className="h-3 w-3 shrink-0" />
                                <span className="truncate">{entry.room}</span>
                              </div>
                            )}
                          </div>
                          <div className="mt-2 flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              title={entry.enabled ? "Pause schedule" : "Resume schedule"}
                              onClick={() =>
                                toggleMutation.mutate({
                                  id: entry.scheduleId,
                                  enabled: !entry.enabled,
                                })
                              }
                            >
                              {entry.enabled ? (
                                <Pause className="h-3 w-3" />
                              ) : (
                                <Play className="h-3 w-3" />
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 text-destructive hover:text-destructive"
                              title="Delete schedule"
                              onClick={() => removeMutation.mutate(entry.scheduleId)}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </RouteTransition>
  );
}

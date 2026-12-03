"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { lecturerCoursesQO } from "@/lib/queries";
import { PageHeader } from "@/components/AppShell";
import { BookOpen, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CourseGlyph } from "@/lib/courseIcons";
import { RouteTransition } from "@/components/RouteTransition";
import { EmptyState } from "@/components/EmptyState";
import { CardSkeleton } from "@/components/Loaders";

export default function LecturerCoursesPage() {
  const { data: courses = [], isLoading } = useQuery(lecturerCoursesQO);
  return (
    <>
      <PageHeader title="My Courses" subtitle="Every course assigned to you this semester." />
      {isLoading ? (
        <CardSkeleton />
      ) : (
        <RouteTransition stagger className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {courses.length === 0 && (
            <EmptyState
              className="col-span-full"
              icon={<BookOpen className="h-7 w-7" />}
              title="No courses yet"
              description="You haven't been assigned to any courses yet."
            />
          )}
          {courses.map((c) => (
            <Link
              key={c.id}
              href={`/lecturer/courses/${c.id}`}
              className="group rounded-2xl border border-border/70 bg-card p-5 shadow-elegant transition hover:-translate-y-0.5 hover:shadow-lift"
            >
              <div className="flex items-center gap-3">
                <CourseGlyph icon={c.icon} color={c.color} seed={c.code} size="md" />
                <div>
                  <div className="font-mono text-xs text-muted-foreground">{c.code}</div>
                  <div className="font-display font-semibold">{c.title}</div>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  {c.enrolledStudentIds.length} students
                </span>
                <Button variant="ghost" size="sm">
                  Open <ArrowRight className="ml-1 h-3.5 w-3.5" />
                </Button>
              </div>
            </Link>
          ))}
        </RouteTransition>
      )}
    </>
  );
}

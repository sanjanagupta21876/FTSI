"use client";

import * as React from "react";
import Link from "next/link";
import {
  Award,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  History,
  Lock,
  Plus,
  Search,
  Send,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/page-header";
import { StatusLabel } from "@/components/shared/status-label";
import { InlineFeedback } from "./inline-feedback";
import { useDemo } from "@/lib/demo/store";
import { formatDisplayDate, formatDisplayDateTime } from "@/lib/dates";
import { formatNumber } from "@/lib/utils";
import { ALL_ROLES, ROLE_META, type AppRole } from "@/lib/constants/roles";

export function AdminHomeDemo() {
  const { state, getSchoolName } = useDemo();

  const activeSchools = state.schools.filter((s) => s.status === "active").length;
  const onboardingSchools = state.schools.filter((s) => s.status === "onboarding").length;
  const proposedMentors = state.mentorAssignments.filter((m) => m.status === "proposed").length;
  const signedScorecards = state.scorecards.filter((s) => s.status === "signed").length;
  const pendingInvites = state.invitations.filter((i) => i.status === "pending").length;
  const overdueReports = state.activities.filter((a) => a.status === "report_due").length;
  const totalStudents = state.schools.reduce((sum, s) => sum + s.studentCount, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Programme overview"
        description="Live portfolio summary across all participating FTSI schools, onboarding progress and approval queues."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="secondary" size="sm">
              <Link href="/demo">10-step demo guide</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/admin/schools">Manage schools</Link>
            </Button>
          </div>
        }
      />

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-ink-muted">Active schools</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{activeSchools}</p>
              <p className="mt-0.5 text-[11px] text-ink-subtle">
                {formatNumber(totalStudents)} students (aggregate)
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-success-soft text-success">
              <Building2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-ink-muted">In onboarding</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{onboardingSchools}</p>
              <p className="mt-0.5 text-[11px] text-ink-subtle">BR-01 checklist gated</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-attention-soft text-attention">
              <ShieldCheck className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-ink-muted">Mentor proposals</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{proposedMentors}</p>
              <p className="mt-0.5 text-[11px] text-ink-subtle">Director approval queue</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary-soft text-primary">
              <UserCheck className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-ink-muted">Scorecards to release</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{signedScorecards}</p>
              <p className="mt-0.5 text-[11px] text-ink-subtle">Dual-signed &amp; waiting</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary-soft text-primary">
              <Award className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Schools table + Queues */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Participating schools</CardTitle>
              <CardDescription>Click Setup to manage onboarding or Open to enter the school workspace.</CardDescription>
            </div>
            <Badge variant="neutral">{state.schools.length} total</Badge>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-surface-subtle text-left text-xs font-medium text-ink-muted">
                <tr>
                  <th className="px-5 py-3">School</th>
                  <th className="px-5 py-3">Board / City</th>
                  <th className="px-5 py-3">Counts</th>
                  <th className="px-5 py-3">Stage</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {state.schools.map((s) => (
                  <tr key={s.id} className="hover:bg-surface-subtle/60">
                    <td className="px-5 py-3 font-medium text-ink">{s.name}</td>
                    <td className="px-5 py-3 text-ink-muted">
                      {s.board} · {s.city}
                    </td>
                    <td className="px-5 py-3 text-xs text-ink-muted tabular-nums">
                      {s.teacherCount} staff · {formatNumber(s.studentCount)} students
                    </td>
                    <td className="px-5 py-3">
                      <StatusLabel status={s.status} />
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap space-x-3">
                      <Link href={`/admin/schools/${s.id}`} className="text-xs font-medium text-primary hover:underline">
                        Setup
                      </Link>
                      <Link href={`/school/${s.id}`} className="text-xs font-medium text-ink-muted hover:text-ink hover:underline inline-flex items-center gap-0.5">
                        Workspace <ExternalLink className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Attention queues</CardTitle>
              <CardDescription>Items needing Merapath or leadership action.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <Link href="/admin/scorecards" className="flex items-center justify-between rounded-md border border-border px-3.5 py-2.5 text-sm hover:border-primary/40 hover:bg-primary-soft/30 transition-colors">
                <span className="flex items-center gap-2 font-medium text-ink">
                  <Award className="h-4 w-4 text-primary" />
                  Scorecards to release
                </span>
                <Badge variant={signedScorecards > 0 ? "primary" : "neutral"}>{signedScorecards}</Badge>
              </Link>
              <Link href="/admin/mentors" className="flex items-center justify-between rounded-md border border-border px-3.5 py-2.5 text-sm hover:border-primary/40 hover:bg-primary-soft/30 transition-colors">
                <span className="flex items-center gap-2 font-medium text-ink">
                  <UserCheck className="h-4 w-4 text-ink-subtle" />
                  Mentor proposals
                </span>
                <Badge variant={proposedMentors > 0 ? "attention" : "neutral"}>{proposedMentors}</Badge>
              </Link>
              <Link href="/admin/users" className="flex items-center justify-between rounded-md border border-border px-3.5 py-2.5 text-sm hover:border-primary/40 hover:bg-primary-soft/30 transition-colors">
                <span className="flex items-center gap-2 font-medium text-ink">
                  <Users className="h-4 w-4 text-ink-subtle" />
                  Pending invitations
                </span>
                <Badge variant="neutral">{pendingInvites}</Badge>
              </Link>
              <Link href="/mentor/reviews" className="flex items-center justify-between rounded-md border border-border px-3.5 py-2.5 text-sm hover:border-primary/40 hover:bg-primary-soft/30 transition-colors">
                <span className="flex items-center gap-2 font-medium text-ink">
                  <Clock className="h-4 w-4 text-attention" />
                  Activity reports due
                </span>
                <Badge variant={overdueReports > 0 ? "danger" : "neutral"}>{overdueReports}</Badge>
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="h-4 w-4 text-ink-subtle" />
                Recent audit events
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {state.auditLog.slice(0, 4).map((entry) => (
                <div key={entry.id} className="text-xs border-b border-border/60 pb-2.5 last:border-0 last:pb-0">
                  <p className="font-medium text-ink leading-snug">{entry.summary}</p>
                  <p className="mt-0.5 text-ink-muted">
                    {entry.actorName} · {getSchoolName(entry.schoolId)}
                  </p>
                </div>
              ))}
              <Link href="/admin/audit-log" className="block text-xs font-medium text-primary hover:underline">
                View full audit log →
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export function AdminSchoolsDemo() {
  const { state, createSchool } = useDemo();
  const [query, setQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [showCreate, setShowCreate] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ ok: boolean; message: string } | null>(null);

  const [name, setName] = React.useState("");
  const [board, setBoard] = React.useState("CBSE");
  const [city, setCity] = React.useState("");
  const [stateName, setStateName] = React.useState("");
  const [udiseCode, setUdiseCode] = React.useState("");
  const [teachers, setTeachers] = React.useState("25");
  const [students, setStudents] = React.useState("500");

  const filtered = state.schools.filter((s) => {
    const matchesStatus = statusFilter === "all" || s.status === statusFilter;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.city.toLowerCase().includes(q) ||
      s.state.toLowerCase().includes(q) ||
      s.board.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const onCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createSchool({
      name,
      board,
      city,
      state: stateName,
      udiseCode,
      teacherCount: Number(teachers) || 20,
      studentCount: Number(students) || 400,
    });
    setFeedback(res);
    if (res.ok) {
      setName("");
      setCity("");
      setStateName("");
      setUdiseCode("");
      setShowCreate(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Schools"
        description="Search, filter and register participating FTSI schools. Every new school starts in Onboarding with the BR-01 checklist."
        breadcrumbs={[{ label: "Overview", href: "/admin" }, { label: "Schools" }]}
        actions={
          <Button size="sm" onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4" />
            Register school
          </Button>
        }
      />

      <InlineFeedback feedback={feedback} onDismiss={() => setFeedback(null)} />

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
          <Input
            placeholder="Search by school, city, state or board…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {["all", "active", "onboarding", "paused"].map((st) => (
            <Button
              key={st}
              size="sm"
              variant={statusFilter === st ? "default" : "secondary"}
              onClick={() => setStatusFilter(st)}
              className="capitalize"
            >
              {st}
            </Button>
          ))}
        </div>
      </div>

      {/* Create School Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" role="dialog" aria-modal="true">
          <Card className="w-full max-w-lg shadow-lg">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Register new school</CardTitle>
                <CardDescription>Seeds the 2026–27 session and mandatory BR-01 onboarding checklist.</CardDescription>
              </div>
              <button type="button" onClick={() => setShowCreate(false)} className="rounded p-1 hover:bg-surface-muted" aria-label="Close modal">
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <form onSubmit={onCreate}>
              <CardContent className="space-y-3.5">
                <div className="space-y-1.5">
                  <Label htmlFor="new-school-name">School name</Label>
                  <Input id="new-school-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Greenfields International School" />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="new-school-board">Board</Label>
                    <select id="new-school-board" value={board} onChange={(e) => setBoard(e.target.value)} className="flex h-10 w-full rounded-md border border-border bg-surface px-3 text-sm">
                      <option>CBSE</option>
                      <option>ICSE</option>
                      <option>State Board</option>
                      <option>IB</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="new-school-udise">UDISE code (optional)</Label>
                    <Input id="new-school-udise" value={udiseCode} onChange={(e) => setUdiseCode(e.target.value)} placeholder="11-digit code" />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="new-school-city">City</Label>
                    <Input id="new-school-city" required value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g., Ahmedabad" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="new-school-state">State</Label>
                    <Input id="new-school-state" required value={stateName} onChange={(e) => setStateName(e.target.value)} placeholder="e.g., Gujarat" />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="new-school-teachers">Teachers (count)</Label>
                    <Input id="new-school-teachers" type="number" min={1} value={teachers} onChange={(e) => setTeachers(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="new-school-students">Students (aggregate count)</Label>
                    <Input id="new-school-students" type="number" min={1} value={students} onChange={(e) => setStudents(e.target.value)} />
                  </div>
                </div>
              </CardContent>
              <div className="flex justify-end gap-2 border-t border-border px-5 py-3.5 bg-surface-subtle/50 rounded-b-lg">
                <Button type="button" variant="secondary" onClick={() => setShowCreate(false)}>Cancel</Button>
                <Button type="submit">Create school</Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-surface-subtle text-left text-xs font-medium text-ink-muted">
              <tr>
                <th className="px-5 py-3">School</th>
                <th className="px-5 py-3">Location</th>
                <th className="px-5 py-3">Onboarding</th>
                <th className="px-5 py-3">Stage</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((s) => {
                const mandatory = s.onboardingItems.filter((i) => i.isMandatory);
                const done = mandatory.filter((i) => i.status === "completed").length;
                return (
                  <tr key={s.id} className="hover:bg-surface-subtle/60">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-ink">{s.name}</p>
                      <p className="text-xs text-ink-muted">{s.board} · {s.sessionLabel}</p>
                    </td>
                    <td className="px-5 py-3.5 text-ink-muted">{s.city}, {s.state}</td>
                    <td className="px-5 py-3.5 text-xs tabular-nums">
                      <span className={done === mandatory.length ? "text-success font-medium" : "text-attention font-medium"}>
                        {done}/{mandatory.length} mandatory
                      </span>
                    </td>
                    <td className="px-5 py-3.5"><StatusLabel status={s.status} /></td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-3">
                      <Button asChild variant="secondary" size="sm">
                        <Link href={`/admin/schools/${s.id}`}>Setup &amp; checklist</Link>
                      </Button>
                      <Button asChild variant="ghost" size="sm">
                        <Link href={`/school/${s.id}`}>Open workspace</Link>
                      </Button>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-sm text-ink-muted">
                    No schools match your search criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

export function AdminSchoolSetupDemo({ schoolId }: { schoolId: string }) {
  const { state, toggleOnboardingItem, activateSchool, getUserName } = useDemo();
  const [feedback, setFeedback] = React.useState<{ ok: boolean; message: string } | null>(null);

  const school = state.schools.find((s) => s.id === schoolId);
  if (!school) {
    return (
      <PageHeader
        title="School not found"
        description="The requested school record does not exist in the demo session."
        breadcrumbs={[{ label: "Schools", href: "/admin/schools" }, { label: "Not found" }]}
      />
    );
  }

  const assignment = state.mentorAssignments.find((m) => m.schoolId === school.id && m.status !== "ended");
  const mandatoryDone = school.onboardingItems.filter((i) => i.isMandatory && i.status === "completed").length;
  const mandatoryTotal = school.onboardingItems.filter((i) => i.isMandatory).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title={school.name}
        description={`${school.board} · ${school.city}, ${school.state} · Registered ${formatDisplayDate(school.registeredOn)}`}
        breadcrumbs={[
          { label: "Overview", href: "/admin" },
          { label: "Schools", href: "/admin/schools" },
          { label: school.name },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusLabel status={school.status} />
            <Button asChild variant="secondary" size="sm">
              <Link href={`/school/${school.id}`}>Open school workspace</Link>
            </Button>
            {school.status !== "active" && (
              <Button size="sm" onClick={() => setFeedback(activateSchool(school.id))}>
                <CheckCircle2 className="h-4 w-4" />
                Activate school
              </Button>
            )}
          </div>
        }
      />

      <InlineFeedback feedback={feedback} onDismiss={() => setFeedback(null)} />

      <div className="grid gap-4 sm:grid-cols-4">
        <Card><CardContent className="p-4"><p className="text-xs text-ink-muted">Academic session</p><p className="mt-1 text-base font-semibold">{school.sessionLabel}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-ink-muted">Teaching staff</p><p className="mt-1 text-base font-semibold tabular-nums">{school.teacherCount}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-ink-muted">Students (aggregate)</p><p className="mt-1 text-base font-semibold tabular-nums">{formatNumber(school.studentCount)}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-ink-muted">Assigned mentor</p><p className="mt-1 text-sm font-semibold">{assignment ? getUserName(assignment.mentorId) : "Not assigned"}</p>{assignment && <div className="mt-1"><StatusLabel status={assignment.status} /></div>}</CardContent></Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Onboarding checklist (BR-01)</CardTitle>
            <CardDescription>
              All {mandatoryTotal} mandatory items must be completed before activating the school.
            </CardDescription>
          </div>
          <Badge variant={mandatoryDone === mandatoryTotal ? "success" : "attention"}>
            {mandatoryDone}/{mandatoryTotal} mandatory complete
          </Badge>
        </CardHeader>
        <CardContent className="p-0 divide-y divide-border">
          {school.onboardingItems.map((item) => (
            <label
              key={item.id}
              className="flex cursor-pointer items-center justify-between gap-4 px-5 py-3.5 hover:bg-surface-subtle/60"
            >
              <span className="flex items-start gap-3 min-w-0">
                <input
                  type="checkbox"
                  checked={item.status === "completed"}
                  onChange={() => toggleOnboardingItem(school.id, item.id)}
                  className="mt-0.5 h-4 w-4 rounded accent-primary"
                />
                <span>
                  <span className="block text-sm font-medium text-ink">{item.label}</span>
                  <span className="text-xs text-ink-muted">
                    {item.isMandatory ? "Mandatory" : "Optional"}
                    {item.completedAt ? ` · Completed ${formatDisplayDate(item.completedAt)} by ${item.completedBy}` : ""}
                  </span>
                </span>
              </span>
              <StatusLabel status={item.status} />
            </label>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export function AdminMentorsDemo() {
  const { state, decideMentorAssignment, proposeMentorAssignment, getSchoolName, getUserName } = useDemo();
  const [feedback, setFeedback] = React.useState<{ ok: boolean; message: string } | null>(null);
  const [schoolId, setSchoolId] = React.useState(state.schools[0]?.id ?? "");
  const [mentorId, setMentorId] = React.useState("u-mentor-2");
  const [startsOn, setStartsOn] = React.useState("2027-01-05");
  const [note, setNote] = React.useState("");

  const mentors = state.users.filter((u) => u.internalRoles.includes("mentor"));

  const onPropose = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(proposeMentorAssignment(schoolId, mentorId, startsOn, note));
    setNote("");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mentor allocation"
        description="Operations proposes mentor assignments; Programme Director approves or ends them. Mentor access follows assignment dates."
        breadcrumbs={[{ label: "Overview", href: "/admin" }, { label: "Mentor allocation" }]}
      />

      <InlineFeedback feedback={feedback} onDismiss={() => setFeedback(null)} />

      <div className="grid gap-4 sm:grid-cols-2">
        {mentors.map((m) => {
          const activeCount = state.mentorAssignments.filter((a) => a.mentorId === m.id && a.status === "active").length;
          return (
            <Card key={m.id}>
              <CardContent className="p-5 flex items-center justify-between">
                <div>
                  <p className="text-base font-semibold text-ink">{m.fullName}</p>
                  <p className="text-xs text-ink-muted">{m.email}</p>
                </div>
                <Badge variant="primary">{activeCount} active school{activeCount === 1 ? "" : "s"}</Badge>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Assignments &amp; proposals</CardTitle>
          <CardDescription>Approving Deccan Valley Academy&apos;s proposal also satisfies its BR-01 mentor onboarding item.</CardDescription>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-surface-subtle text-left text-xs font-medium text-ink-muted">
              <tr>
                <th className="px-5 py-3">School</th>
                <th className="px-5 py-3">Mentor</th>
                <th className="px-5 py-3">Dates</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {state.mentorAssignments.map((ma) => (
                <tr key={ma.id} className="hover:bg-surface-subtle/60">
                  <td className="px-5 py-3.5 font-medium text-ink">{getSchoolName(ma.schoolId)}</td>
                  <td className="px-5 py-3.5">{getUserName(ma.mentorId)}</td>
                  <td className="px-5 py-3.5 text-xs text-ink-muted">
                    {formatDisplayDate(ma.startsOn)} → {ma.endsOn ? formatDisplayDate(ma.endsOn) : "Open"}
                  </td>
                  <td className="px-5 py-3.5"><StatusLabel status={ma.status} /></td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-2">
                    {ma.status === "proposed" && (
                      <>
                        <Button size="sm" onClick={() => setFeedback(decideMentorAssignment(ma.id, "approve"))}>
                          Approve
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => setFeedback(decideMentorAssignment(ma.id, "end", "Proposal declined"))}>
                          Decline
                        </Button>
                      </>
                    )}
                    {ma.status === "active" && (
                      <Button size="sm" variant="secondary" onClick={() => setFeedback(decideMentorAssignment(ma.id, "end", "Handover completed"))}>
                        End assignment
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Propose new assignment</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onPropose} className="grid gap-4 sm:grid-cols-4 items-end">
            <div className="space-y-1.5">
              <Label htmlFor="prop-school">School</Label>
              <select id="prop-school" value={schoolId} onChange={(e) => setSchoolId(e.target.value)} className="flex h-10 w-full rounded-md border border-border bg-surface px-3 text-sm">
                {state.schools.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prop-mentor">Mentor</Label>
              <select id="prop-mentor" value={mentorId} onChange={(e) => setMentorId(e.target.value)} className="flex h-10 w-full rounded-md border border-border bg-surface px-3 text-sm">
                {mentors.map((m) => (
                  <option key={m.id} value={m.id}>{m.fullName}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prop-start">Start date</Label>
              <Input id="prop-start" type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />
            </div>
            <Button type="submit">Propose assignment</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export function AdminUsersDemo() {
  const { state, createInvitation, revokeInvitation, endMembership, getSchoolName } = useDemo();
  const [tab, setTab] = React.useState<"users" | "invitations">("users");
  const [query, setQuery] = React.useState("");
  const [feedback, setFeedback] = React.useState<{ ok: boolean; message: string } | null>(null);
  const [email, setEmail] = React.useState("");
  const [fullName, setFullName] = React.useState("");
  const [role, setRole] = React.useState<AppRole>("coordinator");
  const [schoolId, setSchoolId] = React.useState("sch-horizon");

  const isInternal = ["admin", "programme", "ops", "mentor"].includes(role);

  const onInvite = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createInvitation({
      email,
      fullName,
      role,
      schoolId: isInternal ? null : schoolId,
    });
    setFeedback(res);
    if (res.ok) {
      setEmail("");
      setFullName("");
    }
  };

  const filteredUsers = state.users.filter((u) => {
    const q = query.toLowerCase();
    return !q || u.fullName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Users and invitations"
        description="Invitation-only access model. Internal roles require two-step verification (MFA). No student logins exist in Release 1."
        breadcrumbs={[{ label: "Overview", href: "/admin" }, { label: "Users & invitations" }]}
      />

      <InlineFeedback feedback={feedback} onDismiss={() => setFeedback(null)} />

      <div className="flex gap-2 border-b border-border pb-3">
        <Button size="sm" variant={tab === "users" ? "default" : "secondary"} onClick={() => setTab("users")}>
          Active accounts ({state.users.length})
        </Button>
        <Button size="sm" variant={tab === "invitations" ? "default" : "secondary"} onClick={() => setTab("invitations")}>
          Invitations ({state.invitations.length})
        </Button>
      </div>

      {tab === "users" ? (
        <div className="space-y-4">
          <Input
            placeholder="Search staff by name or email…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="max-w-sm"
          />
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-surface-subtle text-left text-xs font-medium text-ink-muted">
                  <tr>
                    <th className="px-5 py-3">Name &amp; email</th>
                    <th className="px-5 py-3">Roles &amp; scope</th>
                    <th className="px-5 py-3">MFA</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-surface-subtle/60">
                      <td className="px-5 py-3">
                        <p className="font-medium text-ink">{u.fullName}</p>
                        <p className="text-xs text-ink-muted">{u.email}</p>
                      </td>
                      <td className="px-5 py-3 space-y-1">
                        {u.internalRoles.map((r) => (
                          <Badge key={r} variant="primary" className="mr-1">{ROLE_META[r].shortLabel}</Badge>
                        ))}
                        {u.memberships.map((m) => (
                          <div key={m.id} className="flex items-center gap-2 text-xs">
                            <Badge variant={m.status === "active" ? "neutral" : "danger"}>
                              {ROLE_META[m.role].shortLabel} · {getSchoolName(m.schoolId)} ({m.status})
                            </Badge>
                          </div>
                        ))}
                      </td>
                      <td className="px-5 py-3 text-xs">
                        {u.internalRoles.length > 0 ? (
                          <Badge variant="success">Required</Badge>
                        ) : (
                          <Badge variant="neutral">Optional</Badge>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {u.memberships.some((m) => m.status === "active") && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              const activeM = u.memberships.find((m) => m.status === "active");
                              if (activeM) {
                                endMembership(u.id, activeM.id);
                                setFeedback({ ok: true, message: `Ended ${u.fullName}'s membership immediately (demo).` });
                              }
                            }}
                          >
                            End access
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Send 7-day single-use invitation</CardTitle>
              <CardDescription>Tokens are stored only as SHA-256 hashes in PostgreSQL (no real email sent in Demo Mode).</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={onInvite} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 items-end">
                <div className="space-y-1.5">
                  <Label htmlFor="inv-name">Full name</Label>
                  <Input id="inv-name" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Staff name" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inv-email">Email</Label>
                  <Input id="inv-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="staff@school.edu" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inv-role">Role</Label>
                  <select id="inv-role" value={role} onChange={(e) => setRole(e.target.value as AppRole)} className="flex h-10 w-full rounded-md border border-border bg-surface px-3 text-sm">
                    {ALL_ROLES.map((r) => (
                      <option key={r} value={r}>{ROLE_META[r].label}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inv-school">School</Label>
                  <select id="inv-school" disabled={isInternal} value={schoolId} onChange={(e) => setSchoolId(e.target.value)} className="flex h-10 w-full rounded-md border border-border bg-surface px-3 text-sm disabled:opacity-50">
                    {state.schools.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <Button type="submit">
                  <Send className="h-4 w-4" />
                  Send invite
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-surface-subtle text-left text-xs font-medium text-ink-muted">
                  <tr>
                    <th className="px-5 py-3">Invitee</th>
                    <th className="px-5 py-3">Role / Scope</th>
                    <th className="px-5 py-3">Expires</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {state.invitations.map((inv) => (
                    <tr key={inv.id} className="hover:bg-surface-subtle/60">
                      <td className="px-5 py-3">
                        <p className="font-medium text-ink">{inv.fullName}</p>
                        <p className="text-xs text-ink-muted">{inv.email}</p>
                      </td>
                      <td className="px-5 py-3 text-xs">
                        {ROLE_META[inv.role].label} · {getSchoolName(inv.schoolId)}
                      </td>
                      <td className="px-5 py-3 text-xs text-ink-muted">{formatDisplayDate(inv.expiresAt)}</td>
                      <td className="px-5 py-3"><StatusLabel status={inv.status} /></td>
                      <td className="px-5 py-3 text-right">
                        {inv.status === "pending" && (
                          <Button size="sm" variant="secondary" onClick={() => revokeInvitation(inv.id)}>
                            Revoke
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

export function AdminScorecardsDemo() {
  const { state, computeScorecardMetrics, releaseScorecard, getSchoolName } = useDemo();
  const [feedback, setFeedback] = React.useState<{ ok: boolean; message: string } | null>(null);
  const [returnReason, setReturnReason] = React.useState("");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Score release"
        description="Programme Director governance screen. Scorecards require both Principal and Mentor signatures and freeze permanently on release (BR-13)."
        breadcrumbs={[{ label: "Overview", href: "/admin" }, { label: "Score release" }]}
      />

      <InlineFeedback feedback={feedback} onDismiss={() => setFeedback(null)} />

      <div className="space-y-4">
        {state.scorecards.map((sc) => {
          const metrics = computeScorecardMetrics(sc.schoolId);
          return (
            <Card key={sc.id}>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>
                    {getSchoolName(sc.schoolId)} — {sc.period.toUpperCase()} Scorecard (v{sc.version})
                  </CardTitle>
                  <CardDescription>
                    Principal: {sc.principalSignedByName ? `Signed by ${sc.principalSignedByName}` : "Not signed"} · Mentor: {sc.mentorSignedByName ? `Signed by ${sc.mentorSignedByName}` : "Not signed"}
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusLabel status={sc.status} />
                  <Button asChild variant="secondary" size="sm">
                    <Link href={`/school/${sc.schoolId}/scorecards/${sc.period}`}>Inspect details</Link>
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {metrics.map((m) => (
                    <div key={m.areaKey} className="rounded-md border border-border bg-surface-subtle/50 p-3">
                      <p className="text-[11px] font-medium text-ink-muted">{m.label}</p>
                      <p className="mt-1 text-lg font-semibold tabular-nums text-ink">{m.displayValue}</p>
                      <p className="text-[11px] text-ink-subtle tabular-nums">
                        {m.denominator !== null ? `${m.numerator} / ${m.denominator}` : `${m.numerator} accepted`}
                      </p>
                    </div>
                  ))}
                </div>

                {sc.status === "signed" && (
                  <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-end">
                    <div className="flex-1 space-y-1.5">
                      <Label htmlFor={`ret-${sc.id}`}>Return reason (only if returning to draft)</Label>
                      <Input
                        id={`ret-${sc.id}`}
                        placeholder="e.g., Lab log for week 23 needs verification."
                        value={returnReason}
                        onChange={(e) => setReturnReason(e.target.value)}
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button variant="secondary" onClick={() => setFeedback(releaseScorecard(sc.id, "return", returnReason))}>
                        Return with reason
                      </Button>
                      <Button onClick={() => setFeedback(releaseScorecard(sc.id, "release"))}>
                        <Lock className="h-4 w-4" />
                        Release &amp; freeze
                      </Button>
                    </div>
                  </div>
                )}

                {sc.status === "released" && (
                  <p className="text-xs text-success font-medium">
                    Frozen permanently on {formatDisplayDateTime(sc.releasedAt)} by {sc.releasedByName} (BR-13).
                  </p>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export function AdminSettingsDemo() {
  const { state, updateSetting } = useDemo();
  const [feedback, setFeedback] = React.useState<{ ok: boolean; message: string } | null>(null);
  const [editing, setEditing] = React.useState<Record<string, string>>({});

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reference data and settings"
        description="System rules, toolkit version and privacy policy stored as configuration data — never hardcoded."
        breadcrumbs={[{ label: "Overview", href: "/admin" }, { label: "Settings & data" }]}
      />

      <InlineFeedback feedback={feedback} onDismiss={() => setFeedback(null)} />

      <div className="space-y-4">
        {state.settings.map((s) => {
          const val = editing[s.key] ?? s.value;
          return (
            <Card key={s.key}>
              <CardContent className="p-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="space-y-1 max-w-xl">
                  <p className="text-sm font-semibold text-ink">{s.label}</p>
                  <p className="text-xs text-ink-muted">{s.description}</p>
                  <p className="text-[11px] text-ink-subtle">Key: <code className="font-mono">{s.key}</code> · Updated {formatDisplayDate(s.updatedAt)}</p>
                </div>
                <div className="flex gap-2 w-full sm:w-auto">
                  <Input
                    value={val}
                    onChange={(e) => setEditing((prev) => ({ ...prev, [s.key]: e.target.value }))}
                    className="sm:w-72"
                  />
                  <Button
                    variant="secondary"
                    onClick={() => {
                      updateSetting(s.key, val);
                      setFeedback({ ok: true, message: `Updated "${s.label}" and recorded in audit log.` });
                    }}
                  >
                    Save
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export function AdminAuditLogDemo() {
  const { state, getSchoolName } = useDemo();
  const [query, setQuery] = React.useState("");

  const filtered = state.auditLog.filter((entry) => {
    const q = query.trim().toLowerCase();
    return (
      !q ||
      entry.summary.toLowerCase().includes(q) ||
      entry.action.toLowerCase().includes(q) ||
      entry.actorName.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit log"
        description="Append-only immutable trail of approvals, baseline locks, score releases, invitations and configuration changes."
        breadcrumbs={[{ label: "Overview", href: "/admin" }, { label: "Audit log" }]}
      />

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
        <Input placeholder="Filter by actor, action or description…" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-9" />
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-surface-subtle text-left text-xs font-medium text-ink-muted">
              <tr>
                <th className="px-5 py-3">Timestamp (IST)</th>
                <th className="px-5 py-3">Actor</th>
                <th className="px-5 py-3">Action</th>
                <th className="px-5 py-3">School</th>
                <th className="px-5 py-3">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((entry) => (
                <tr key={entry.id} className="hover:bg-surface-subtle/60">
                  <td className="px-5 py-3 text-xs text-ink-muted whitespace-nowrap">
                    {formatDisplayDateTime(entry.at)}
                  </td>
                  <td className="px-5 py-3 font-medium text-ink whitespace-nowrap">{entry.actorName}</td>
                  <td className="px-5 py-3">
                    <code className="rounded bg-surface-muted px-1.5 py-0.5 text-[11px] font-mono text-ink">
                      {entry.action}
                    </code>
                  </td>
                  <td className="px-5 py-3 text-xs text-ink-muted whitespace-nowrap">{getSchoolName(entry.schoolId)}</td>
                  <td className="px-5 py-3 text-xs text-ink">{entry.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

"use client";

import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { CreateActivity, ToDo, Today, useSchoolHome } from "./parts";

export function TeacherHome({ schoolId }: { schoolId: string }) {
  const { user, base } = useSchoolHome(schoolId);
  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader title={`Hello, ${user.fullName}`} scene={1} actions={<CreateActivity schoolId={schoolId} large />} />
      <Today schoolId={schoolId} />
      <ToDo schoolId={schoolId} title="To do" empty={<>You have no reports or corrections waiting. <Link href={`${base}/calendar`} className="font-medium text-primary hover:underline">Look at the calendar</Link> to plan your next activity.</>} />
    </div>
  );
}

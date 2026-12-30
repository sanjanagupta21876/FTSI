"use client";

import { Field, type Values } from "@/components/shared/kit";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { SchoolInput } from "../types";

export const BOARDS = ["CBSE", "ICSE", "State Board", "IB", "Cambridge"];

export const readSchoolFields = (v: Values): SchoolInput => ({ name: v.text("name"), board: v.text("board"), city: v.text("city"), state: v.text("state"), teacherCount: v.number("teacherCount") });

export function SchoolFields({ school }: { school?: SchoolInput }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="School name" className="sm:col-span-2"><Input name="name" defaultValue={school?.name} /></Field>
      <Field label="Board"><Select name="board" defaultValue={school?.board ?? "CBSE"}>{BOARDS.map((b) => <option key={b}>{b}</option>)}</Select></Field>
      {!school && <Field label="School code" hint="Must be unique, for example DEMO-ABC-06."><Input name="udiseCode" /></Field>}
      <Field label="City"><Input name="city" defaultValue={school?.city} /></Field>
      <Field label="State"><Input name="state" defaultValue={school?.state} /></Field>
      <Field label="Number of teachers"><Input name="teacherCount" type="number" min={0} defaultValue={school?.teacherCount} /></Field>
    </div>
  );
}

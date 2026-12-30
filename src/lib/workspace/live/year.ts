"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

/** The closed session a person is reading. It only picks what to show: the database still decides what they may see. */
const YEAR_COOKIE = "ftsi_year";

export async function openYear(schoolId: string, yearId: string | null) {
  const school = z.uuid().parse(schoolId);
  const jar = await cookies();
  if (yearId) jar.set(YEAR_COOKIE, z.uuid().parse(yearId), { httpOnly: true, sameSite: "lax", path: "/", secure: process.env.NODE_ENV === "production" });
  else jar.delete(YEAR_COOKIE);
  redirect(`/school/${school}${yearId ? "/scorecards" : ""}`);
}

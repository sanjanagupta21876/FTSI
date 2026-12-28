/**
 * Centralised interface copy (Blueprint Section 3.1: ready for later translation).
 * Follows Section 11.2 school-friendly wording rules:
 * - "Return with a reason", not "Reject"
 * - "Year plan", not "Programme instance"
 */
export const MESSAGES = {
  brand: {
    name: "FTSI OS",
    fullName: "Future Tech School Initiative",
    organisation: "Merapath Education Limited",
    tagline: "Programme Operating System",
  },
  privacy: {
    freeTextHint: "Do not enter student names, contact details or incident details.",
    studentMediaNotice:
      "Student photos and records remain in the school's own drive. Add a verified https:// link with consent confirmed.",
  },
  states: {
    loading: "Loading workspace data…",
    offline: "Saved on this device. Not sent yet.",
    noPermission: "You do not have access to this school or page.",
    notFound: "We could not find that record.",
    systemError: "Something went wrong. Try again or share the reference number with support.",
    supabaseUnconfiguredTitle: "Database connection required",
    supabaseUnconfiguredBody:
      "Supabase environment variables are not configured in this workspace yet. Copy .env.example to .env.local and add your Mumbai-region Supabase URL and anon key to enable live sign-in and database queries.",
  },
  actions: {
    returnWithReason: "Return with a reason",
    saveChanges: "Save changes",
    signIn: "Sign in",
    signOut: "Sign out",
    switchWorkspace: "Switch workspace",
  },
} as const;

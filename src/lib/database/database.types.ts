/**
 * Generated-compatible TypeScript definitions matching our 45-table Release 1
 * Supabase schema (`supabase/migrations/202612280002_core_tables.sql`).
 * Regenerate against a live/local Supabase instance with: `npm run db:types`
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type AuditCols = {
  id: string;
  created_at: string;
  updated_at: string;
  created_by: string | null;
};

type SchoolScopedCols = AuditCols & {
  school_id: string;
};

type TableDef<Row, Insert = Partial<Row>, Update = Partial<Row>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export interface Database {
  public: {
    Tables: {
      profiles: TableDef<
        AuditCols & {
          full_name: string;
          email: string;
          phone: string | null;
          digest_enabled: boolean;
          is_active: boolean;
          last_seen_at: string | null;
        }
      >;
      internal_roles: TableDef<
        AuditCols & {
          user_id: string;
          role: "admin" | "programme" | "ops" | "mentor";
          starts_on: string;
          ends_on: string | null;
          is_active: boolean;
        }
      >;
      school_memberships: TableDef<
        SchoolScopedCols & {
          user_id: string;
          role: "principal" | "coordinator" | "pillar_lead" | "teacher";
          starts_on: string;
          ends_on: string | null;
          status: "active" | "ended";
        }
      >;
      invitations: TableDef<
        AuditCols & {
          school_id: string | null;
          email: string;
          full_name: string | null;
          role:
            | "admin"
            | "programme"
            | "ops"
            | "mentor"
            | "principal"
            | "coordinator"
            | "pillar_lead"
            | "teacher";
          token_hash: string;
          sent_at: string | null;
          expires_at: string;
          accepted_at: string | null;
          revoked_at: string | null;
        }
      >;
      approval_delegations: TableDef<
        SchoolScopedCols & {
          from_user_id: string;
          to_user_id: string;
          starts_on: string;
          ends_on: string;
          reason: string | null;
        }
      >;
      support_grants: TableDef<
        SchoolScopedCols & {
          user_id: string;
          reason: string;
          expires_at: string;
        }
      >;
      schools: TableDef<
        AuditCols & {
          name: string;
          board: string;
          city: string;
          state: string;
          address: string | null;
          udise_code: string | null;
          status: "prospect" | "onboarding" | "active" | "paused" | "closed";
          timezone: string;
          registered_on: string;
          launch_on: string | null;
          activated_on: string | null;
          profile: Record<string, Json>;
        }
      >;
      mou_templates: TableDef<AuditCols & { version: number; status: "draft" | "approved" | "retired"; body: string; approved_by: string | null; approved_at: string | null }>;
      mous: TableDef<
        SchoolScopedCols & {
          template_id: string;
          number: string;
          version: number;
          status: "draft" | "review" | "changes" | "agreed" | "signed" | "cancelled";
          starts_on: string;
          ends_on: string;
          pillars: number[];
          commercial_terms: string;
          ftsi_name: string;
          ftsi_title: string;
          school_name: string;
          school_title: string;
          body: string;
          change_request: string | null;
          agreed_by: string | null;
          agreed_at: string | null;
          signed_on: string | null;
          history: Array<{ at: string; by: string | null; text: string }>;
        }
      >;
      mou_files: TableDef<SchoolScopedCols & { mou_id: string; kind: "school_copy" | "final"; path: string; name: string; size_bytes: number }>;
      induction_reads: TableDef<SchoolScopedCols & { user_id: string; part: "welcome" | "pillars" | "year" | "school_roles" | "ftsi_roles" | "policies" | "results" }>;
      orientation_sessions: TableDef<
        AuditCols & {
          school_id: string | null;
          title: string;
          about: string;
          agenda: string;
          host: string;
          starts_at: string;
          minutes: number;
          meeting_url: string;
          audience: Array<"principal" | "coordinator" | "pillar_lead" | "teacher">;
          status: "scheduled" | "held" | "cancelled";
          cancel_reason: string | null;
          recording_url: string | null;
          materials: Array<{ label: string; url: string }>;
        }
      >;
      orientation_seats: TableDef<SchoolScopedCols & { session_id: string; user_id: string; attended: boolean | null; rating: number | null; feedback: string | null }>;
      academic_sessions: TableDef<
        SchoolScopedCols & {
          label: string;
          next_goals: string[];
          previous_id: string | null;
          checked_at: string | null;
          checked_by: string | null;
          closed_at: string | null;
          closed_reason: string | null;
          starts_on: string;
          ends_on: string;
          status: "planned" | "active" | "closed";
          teacher_count: number;
          student_count: number;
        }
      >;
      class_sections: TableDef<
        SchoolScopedCols & {
          session_id: string;
          grade: number;
          section: string;
          girls_count: number;
          boys_count: number;
        }
      >;
      mentor_assignments: TableDef<
        SchoolScopedCols & {
          mentor_id: string;
          starts_on: string;
          ends_on: string | null;
          status: "proposed" | "active" | "ended";
          approved_by: string | null;
          approved_at: string | null;
          handover_note: string | null;
          end_reason: string | null;
        }
      >;
      onboarding_items: TableDef<
        SchoolScopedCols & {
          key: string;
          label: string;
          is_mandatory: boolean;
          status: "pending" | "completed" | "waived";
          completed_by: string | null;
          completed_at: string | null;
          file_id: string | null;
        }
      >;
      pillar_leads: TableDef<
        SchoolScopedCols & {
          session_id: string;
          pillar_id: string;
          user_id: string;
        }
      >;
      club_chapters: TableDef<
        SchoolScopedCols & {
          session_id: string;
          name: string;
          teacher_champion_id: string | null;
          meeting_day: string | null;
        }
      >;
      pillars: TableDef<
        AuditCols & {
          number: number;
          name: string;
          short_name: string;
          sort_order: number;
        }
      >;
      audit_questions: TableDef<
        AuditCols & {
          pillar_id: string;
          version: string;
          position: number;
          text: string;
        }
      >;
      pillar_level_texts: TableDef<
        AuditCols & {
          pillar_id: string;
          version: string;
          level: number;
          title: string;
          description: string;
        }
      >;
      task_templates: TableDef<
        AuditCols & {
          version: string;
          pillar_id: string | null;
          task_id: string;
          activity_code: string | null;
          action: string;
          output: string | null;
          software_role: string;
          repeats: string;
          priority: string;
          depends_on_advisory: string | null;
          class_group: string | null;
          event: string | null;
          days_after_start: number | null;
        }
      >;
      plan_steps: TableDef<
        SchoolScopedCols & {
          plan_id: string;
          template_id: string;
          occurrence: number;
          status: "planned" | "not_this_year";
          planned_on: string | null;
          class_section_ids: string[];
          teacher_id: string | null;
          reason: string | null;
        }
      >;
      school_tasks: TableDef<
        SchoolScopedCols & {
          session_id: string;
          template_id: string;
          occurrence_key: string;
          starts_on: string;
          due_on: string;
          owner_id: string | null;
          owner_chosen: boolean;
          status: "open" | "done" | "not_needed";
          reason: string | null;
          closed_by_plan: boolean;
          closed_at: string | null;
          closed_by: string | null;
          history: Array<{ at: string; text: string }>;
        }
      >;
      activity_templates: TableDef<
        AuditCols & {
          pillar_id: string;
          version: string;
          title: string;
          type: string;
          suggested_month: number | null;
          support_level: "guide" | "assist" | "deliver";
          description: string;
          code: string | null;
          windows: Array<[number, number]>;
        }
      >;
      capsules: TableDef<
        AuditCols & {
          pillar_id: string;
          version: string;
          title: string;
          grade_from: number;
          grade_to: number;
          is_required: boolean;
        }
      >;
      target_templates: TableDef<
        AuditCols & {
          pillar_id: string;
          version: string;
          key: string;
          label: string;
          unit: string;
          suggested_value: number;
          scorecard_area_key: string | null;
        }
      >;
      evidence_requirements: TableDef<
        AuditCols & {
          pillar_id: string | null;
          version: string;
          key: string;
          label: string;
          requires_link_for_student_media: boolean;
          sort_order: number;
        }
      >;
      audits: TableDef<
        SchoolScopedCols & {
          session_id: string;
          kind: "baseline" | "endline";
          question_version: string;
          status: "draft" | "verified" | "principal_signed" | "locked";
          visit_on: string | null;
          due_on: string | null;
          gaps: string[];
          gap_pillars: number[];
          return_reason: string | null;
          signed_by_principal_id: string | null;
          signed_by_principal_at: string | null;
          signed_by_mentor_id: string | null;
          signed_by_mentor_at: string | null;
          locked_at: string | null;
          is_current: boolean;
        }
      >;
      audit_answers: TableDef<
        SchoolScopedCols & {
          audit_id: string;
          question_id: string;
          answer: "yes" | "partly" | "no";
          note: string | null;
        }
      >;
      audit_levels: TableDef<
        SchoolScopedCols & {
          audit_id: string;
          pillar_id: string;
          level: number;
          suggested_level: number | null;
        }
      >;
      survey_totals: TableDef<
        SchoolScopedCols & {
          audit_id: string;
          survey: "teacher_ai" | "student_ai" | "student_cyber";
          respondents: number;
          average_score: number;
        }
      >;
      blocked_dates: TableDef<
        SchoolScopedCols & {
          session_id: string;
          starts_on: string;
          ends_on: string;
          kind: "exam" | "holiday" | "event" | "practical";
          label: string;
        }
      >;
      annual_plans: TableDef<
        SchoolScopedCols & {
          session_id: string;
          version: number;
          status: "draft" | "submitted" | "approved" | "superseded";
          goals: string[];
          starts_later_pillars: Json;
          submitted_at: string | null;
          decided_by: string | null;
          decided_on_behalf_of: string | null;
          decided_at: string | null;
          return_reason: string | null;
        }
      >;
      plan_suggestions: TableDef<
        SchoolScopedCols & {
          session_id: string;
          pillar_id: string;
          source: "audit" | "activity" | "scorecard";
          text: string;
          status: "open" | "used" | "dismissed";
        }
      >;
      plan_targets: TableDef<
        SchoolScopedCols & {
          plan_id: string;
          target_template_id: string;
          agreed_value: number;
        }
      >;
      activities: TableDef<
        SchoolScopedCols & {
          session_id: string;
          plan_id: string | null;
          pillar_id: string;
          type: string;
          title: string;
          objective: string;
          expected_outcome: string;
          linked_pillars: number[];
          updates: Array<{ id: string; at: string; byName: string; text: string }>;
          planned_on: string;
          start_time: string | null;
          venue: string | null;
          teacher_id: string;
          support_level: "guide" | "assist" | "deliver";
          capsule_id: string | null;
          template_id: string | null;
          occurrence: number | null;
          is_staff_or_parent: boolean;
          clash_override_reason: string | null;
          status:
            | "draft"
            | "submitted"
            | "approved"
            | "report_due"
            | "report_submitted"
            | "accepted"
            | "cancelled";
          approved_by: string | null;
          approved_on_behalf_of: string | null;
          approved_at: string | null;
          return_reason: string | null;
          cancel_reason: string | null;
        }
      >;
      activity_sections: TableDef<
        SchoolScopedCols & {
          activity_id: string;
          class_section_id: string;
        }
      >;
      activity_checks: TableDef<
        SchoolScopedCols & {
          activity_id: string;
          key: "approval" | "room_devices" | "consent" | "safety_plan";
          is_done: boolean;
          not_needed_reason: string | null;
        }
      >;
      activity_improvements: TableDef<
        SchoolScopedCols & {
          activity_id: string;
          template_id: string | null;
          activity_type: string;
          text: string;
          proposed_side: "school" | "mentor";
          proposed_by: string;
          agreed_by: string | null;
          agreed_at: string | null;
        }
      >;
      activity_reports: TableDef<
        SchoolScopedCols & {
          activity_id: string;
          conducted_on: string;
          girls: number;
          boys: number;
          teachers: number;
          guests: number;
          total_attendance: number;
          outcome_text: string;
          what_students_learnt: string | null;
          what_to_change: string | null;
          rating: number | null;
          quiz_average: number | null;
          quiz_respondents: number | null;
          photo_links: string[];
          photo_consent: boolean;
          due_on: string;
          first_submitted_at: string | null;
          submitted_at: string | null;
          status: "draft" | "submitted" | "accepted" | "returned";
          review_note: string | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
        }
      >;
      files: TableDef<
        SchoolScopedCols & {
          bucket: string;
          path: string;
          name: string;
          mime_type: string;
          size_bytes: number;
          scan_status: "pending" | "clean" | "blocked";
        }
      >;
      help_messages: TableDef<
        SchoolScopedCols & {
          activity_id: string | null;
          pillar_id: string | null;
          side: "school" | "mentor";
          author_id: string;
          text: string;
        }
      >;
      evidence_items: TableDef<
        SchoolScopedCols & {
          session_id: string;
          requirement_id: string | null;
          activity_id: string | null;
          title: string;
          evidence_on: string;
          storage: "link" | "file" | "held_at_school";
          url: string | null;
          file_id: string | null;
          has_student_media: boolean;
          consent_confirmed: boolean;
          status: "added" | "accepted" | "returned";
          link_broken_at: string | null;
          link_broken_by: string | null;
          review_note: string | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
        }
      >;
      lab_period_logs: TableDef<
        SchoolScopedCols & {
          session_id: string;
          week_starts_on: string;
          timetabled: number;
          used: number;
        }
      >;
      check_ins: TableDef<
        SchoolScopedCols & {
          mentor_id: string;
          held_on: string;
          done: string;
          due: string;
          blocked: string;
          next_step: string;
        }
      >;
      visits: TableDef<
        SchoolScopedCols & {
          session_id: string;
          mentor_id: string;
          month: string;
          planned_on: string;
          held_on: string | null;
          observation: string | null;
          status: "planned" | "held" | "closed";
          principal_agreed_by: string | null;
          principal_agreed_at: string | null;
        }
      >;
      visit_pillar_notes: TableDef<
        SchoolScopedCols & {
          visit_id: string;
          pillar_id: string;
          planned_count: number;
          done_count: number;
          main_result: string | null;
          help_needed: string | null;
        }
      >;
      actions: TableDef<
        SchoolScopedCols & {
          source_type: "audit" | "check_in" | "visit" | "scorecard" | "manual";
          pillar_id: string | null;
          source_id: string | null;
          title: string;
          owner_id: string;
          due_on: string;
          status: "open" | "done" | "cancelled";
          completed_at: string | null;
        }
      >;
      recovery_plans: TableDef<
        SchoolScopedCols & {
          session_id: string;
          pillar_id: string;
          quarter: "q1" | "q2" | "q3" | "q4";
          cause: string;
          owner_id: string;
          starts_on: string;
          due_on: string;
          expected_result: string;
          status: "open" | "achieved" | "missed" | "replaced";
          actual_result: string | null;
        }
      >;
      indicator_entries: TableDef<
        SchoolScopedCols & {
          session_id: string;
          quarter: "start" | "q1" | "q2" | "q3" | "q4";
          key: string;
          numerator: number;
          denominator: number | null;
          source_note: string | null;
          confirmed_by: string | null;
          confirmed_at: string | null;
        }
      >;
      scorecards: TableDef<
        SchoolScopedCols & {
          session_id: string;
          period: "start" | "q1" | "q2" | "q3" | "q4";
          version: number;
          status: "draft" | "ready" | "signed" | "released";
          snapshot: Json | null;
          prepared_by: string | null;
          prepared_at: string | null;
          answers: Json;
          return_reason: string | null;
          correction_reason: string | null;
          principal_signed_by: string | null;
          principal_signed_at: string | null;
          mentor_signed_by: string | null;
          mentor_signed_at: string | null;
          released_by: string | null;
          released_at: string | null;
        }
      >;
      scorecard_values: TableDef<
        SchoolScopedCols & {
          scorecard_id: string;
          area_key:
            | "teacher_competency"
            | "student_learning"
            | "cyber_safety_awareness"
            | "ai_in_teaching"
            | "innovation_projects"
            | "lab_utilisation"
            | "industry_engagement";
          value: number | null;
          numerator: number | null;
          denominator: number | null;
          target_value: number | null;
          is_complete: boolean;
          calculated_at: string;
        }
      >;
      registration_requests: TableDef<{
        id: string;
        reference: string;
        status: "new" | "contacted" | "clarification" | "approved" | "declined";
        school_name: string;
        board: string;
        city: string;
        state: string;
        udise_code: string | null;
        lowest_class: number;
        highest_class: number;
        student_count: number;
        teacher_count: number;
        principal_name: string;
        principal_email: string;
        coordinator_name: string;
        coordinator_email: string;
        coordinator_phone: string;
        principal_agrees: boolean;
        audit_date_1: string;
        audit_date_2: string;
        note: string | null;
        office_notes: Array<{ at: string; by: string; text: string }>;
        profile: Record<string, Json>;
        history: Array<{ at: string; by: string | null; kind: "contacted" | "question" | "answer" | "approved" | "declined"; text: string | null }>;
        decline_reason: string | null;
        decided_by: string | null;
        decided_at: string | null;
        school_id: string | null;
        created_at: string;
        updated_at: string;
      }>;
      notifications: TableDef<
        AuditCols & {
          user_id: string;
          school_id: string | null;
          event: string;
          title: string;
          path: string;
          priority: "normal" | "high";
          read_at: string | null;
          emailed_at: string | null;
          dedupe_key: string;
        }
      >;
      audit_log: TableDef<{
        id: string;
        actor_id: string | null;
        school_id: string | null;
        action: string;
        entity: string;
        entity_id: string | null;
        before: Json | null;
        after: Json | null;
        at: string;
      }>;
      settings: TableDef<
        AuditCols & {
          key: string;
          value: Json;
          changed_reason: string | null;
        }
      >;
    };
    Views: {
      school_stage_facts: {
        Row: { school_id: string } & Record<"register" | "audit" | "plan" | "train" | "engage" | "connect" | "build" | "assess", boolean>;
        Relationships: [];
      };
    };
    Functions: {
      rpc_register_school: { Args: { p_id: string; p_name: string; p_board: string; p_city: string; p_state: string; p_udise_code: string; p_teacher_count: number }; Returns: Database["public"]["Tables"]["schools"]["Row"] };
      rpc_update_school: { Args: { p_school_id: string; p_name: string; p_board: string; p_city: string; p_state: string; p_teacher_count: number }; Returns: Database["public"]["Tables"]["schools"]["Row"] };
      rpc_activate_school: { Args: { p_school_id: string }; Returns: Database["public"]["Tables"]["schools"]["Row"] };
      rpc_set_school_status: { Args: { p_school_id: string; p_status: string; p_reason: string }; Returns: Database["public"]["Tables"]["schools"]["Row"] };
      rpc_set_academic_session: { Args: { p_school_id: string; p_start_year: number }; Returns: Database["public"]["Tables"]["academic_sessions"]["Row"] };
      rpc_set_onboarding_item: { Args: { p_item_id: string; p_done: boolean }; Returns: Database["public"]["Tables"]["onboarding_items"]["Row"] };
      rpc_add_class_section: { Args: { p_school_id: string; p_grade: number; p_section: string; p_girls: number; p_boys: number }; Returns: Database["public"]["Tables"]["class_sections"]["Row"] };
      rpc_remove_class_section: { Args: { p_school_id: string; p_id: string }; Returns: Database["public"]["Tables"]["class_sections"]["Row"] };
      rpc_set_pillar_lead: { Args: { p_school_id: string; p_pillar_number: number; p_user_id?: string }; Returns: undefined };
      rpc_save_club: { Args: { p_school_id: string; p_id: string | null; p_name: string; p_champion_id: string; p_meeting_day: string }; Returns: Database["public"]["Tables"]["club_chapters"]["Row"] };
      rpc_propose_mentor: { Args: { p_school_id: string; p_mentor_id: string; p_starts_on: string; p_note?: string }; Returns: Database["public"]["Tables"]["mentor_assignments"]["Row"] };
      rpc_decide_mentor: { Args: { p_id: string; p_approve: boolean }; Returns: Database["public"]["Tables"]["mentor_assignments"]["Row"] };
      rpc_update_my_profile: { Args: { p_full_name: string; p_phone: string | null; p_digest_enabled: boolean }; Returns: Database["public"]["Tables"]["profiles"]["Row"] };
      rpc_mark_notification_read: { Args: { p_notification_id: string }; Returns: Database["public"]["Tables"]["notifications"]["Row"] };
      rpc_submit_registration: { Args: { p_id: string; p_details: Json }; Returns: string };
      rpc_public_video_url: { Args: Record<string, never>; Returns: string | null };
      rpc_add_registration_note: { Args: { p_id: string; p_text: string }; Returns: undefined };
      rpc_set_registration_status: { Args: { p_id: string; p_status: string; p_reason?: string }; Returns: undefined };
      rpc_approve_registration: { Args: { p_id: string; p_is_different_school: boolean }; Returns: string };
      rpc_store_scorecard: { Args: { p_actor: string; p: Json }; Returns: string };
      rpc_run_daily: { Args: Record<string, never>; Returns: Json };
      rpc_claim_digests: { Args: { p_limit: number }; Returns: Array<{ user_id: string; email: string; full_name: string; ids: string[]; items: Array<{ title: string; path: string }> }> };
      rpc_release_digest: { Args: { p_ids: string[] }; Returns: undefined };
      rpc_registration_status: { Args: { p_reference: string; p_email: string }; Returns: Json };
      rpc_answer_registration: { Args: { p_reference: string; p_email: string; p_text: string }; Returns: undefined };
      rpc_run: { Args: { p_name: string; p: Json }; Returns: string };
      rpc_create_invitation: { Args: { p_role: string; p_school_id: string | null; p_email: string; p_full_name: string; p_token_hash: string }; Returns: string };
      rpc_resend_invitation: { Args: { p_id: string; p_token_hash: string }; Returns: undefined };
      rpc_accept_invitation: { Args: { p_token: string; p_full_name?: string }; Returns: Json };
      rpc_read_invitation: { Args: { p_token: string }; Returns: Json };
      rpc_get_shared_settings: { Args: Record<string, never>; Returns: Json };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

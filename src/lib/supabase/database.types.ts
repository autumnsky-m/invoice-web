export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      companies: {
        Row: {
          closed_at: string | null
          created_at: string
          document_prefix: string
          id: string
          kind: string
          name: string
          purge_at: string | null
          purged_at: string | null
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_at?: string
          document_prefix?: string
          id?: string
          kind?: string
          name: string
          purge_at?: string | null
          purged_at?: string | null
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          document_prefix?: string
          id?: string
          kind?: string
          name?: string
          purge_at?: string | null
          purged_at?: string | null
        }
        Relationships: []
      }
      event_attendees: {
        Row: {
          event_id: string
          member_id: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          member_id: string
        }
        Update: {
          event_id?: string
          member_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_attendees_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_attendees_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          company_id: string
          created_by: string | null
          ends_at: string | null
          ends_on: string
          id: string
          kind: string
          memo: string
          place: string
          revision: number
          starts_at: string | null
          starts_on: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id?: string
          created_by?: string | null
          ends_at?: string | null
          ends_on: string
          id: string
          kind: string
          memo?: string
          place?: string
          revision?: number
          starts_at?: string | null
          starts_on: string
          title: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_by?: string | null
          ends_at?: string | null
          ends_on?: string
          id?: string
          kind?: string
          memo?: string
          place?: string
          revision?: number
          starts_at?: string | null
          starts_on?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      holidays: {
        Row: {
          company_id: string | null
          day: string
          id: number
          name: string
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          day: string
          id?: never
          name: string
        }
        Update: {
          company_id?: string | null
          day?: string
          id?: never
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "holidays_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      leave_archive: {
        Row: {
          accruals: NonNullable<Json>
          company_id: string
          grants: NonNullable<Json>
          hire_date: string | null
          left_at: string
          member_id: string
          name: string
          purge_at: string
          requests: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          accruals?: NonNullable<Json>
          company_id?: string
          grants: NonNullable<Json>
          hire_date?: string | null
          left_at?: string
          member_id: string
          name: string
          purge_at?: string
          requests: NonNullable<Json>
        }
        Update: {
          accruals?: NonNullable<Json>
          company_id?: string
          grants?: NonNullable<Json>
          hire_date?: string | null
          left_at?: string
          member_id?: string
          name?: string
          purge_at?: string
          requests?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "leave_archive_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      leave_grants: {
        Row: {
          applies_on: string
          company_id: string
          created_at: string
          created_by: string | null
          days: number
          id: string
          kind: string
          member_id: string
          memo: string
        }
        ComputedFields: never
        Insert: {
          applies_on: string
          company_id?: string
          created_at?: string
          created_by?: string | null
          days: number
          id?: string
          kind: string
          member_id: string
          memo?: string
        }
        Update: {
          applies_on?: string
          company_id?: string
          created_at?: string
          created_by?: string | null
          days?: number
          id?: string
          kind?: string
          member_id?: string
          memo?: string
        }
        Relationships: [
          {
            foreignKeyName: "leave_grants_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leave_grants_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leave_grants_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      leave_members: {
        Row: {
          company_id: string
          entered_by: string
          hire_date: string
          member_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id?: string
          entered_by: string
          hire_date: string
          member_id: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          entered_by?: string
          hire_date?: string
          member_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "leave_members_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leave_members_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      leave_requests: {
        Row: {
          company_id: string
          created_at: string
          day_minutes: number
          decided_at: string | null
          decided_by: string | null
          ends_on: string
          half: string | null
          id: string
          member_id: string
          minutes: number
          reason: string
          starts_at: string | null
          starts_on: string
          status: string
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id?: string
          created_at?: string
          day_minutes: number
          decided_at?: string | null
          decided_by?: string | null
          ends_on: string
          half?: string | null
          id: string
          member_id: string
          minutes: number
          reason?: string
          starts_at?: string | null
          starts_on: string
          status: string
          unit: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          day_minutes?: number
          decided_at?: string | null
          decided_by?: string | null
          ends_on?: string
          half?: string | null
          id?: string
          member_id?: string
          minutes?: number
          reason?: string
          starts_at?: string | null
          starts_on?: string
          status?: string
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "leave_requests_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leave_requests_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leave_requests_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      leave_settings: {
        Row: {
          approval_required: boolean
          calc_mode: string
          company_id: string
          daily_hours: number
          smallest_unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approval_required?: boolean
          calc_mode?: string
          company_id?: string
          daily_hours?: number
          smallest_unit?: string
          updated_at?: string
        }
        Update: {
          approval_required?: boolean
          calc_mode?: string
          company_id?: string
          daily_hours?: number
          smallest_unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "leave_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      member_events: {
        Row: {
          action: string
          actor_id: string | null
          automatic: boolean
          company_id: string
          created_at: string
          from_role: string | null
          from_status: string | null
          id: string
          member_id: string | null
          to_role: string
          to_status: string
          transfer_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          automatic?: boolean
          company_id?: string
          created_at?: string
          from_role?: string | null
          from_status?: string | null
          id?: string
          member_id?: string | null
          to_role: string
          to_status: string
          transfer_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          automatic?: boolean
          company_id?: string
          created_at?: string
          from_role?: string | null
          from_status?: string | null
          id?: string
          member_id?: string | null
          to_role?: string
          to_status?: string
          transfer_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "member_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_events_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      minutes: {
        Row: {
          author_id: string | null
          body: NonNullable<Json>
          company_id: string
          copied: boolean
          created_at: string
          id: string
          project_name: string
          revision: number
          trash_batch_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          body: NonNullable<Json>
          company_id?: string
          copied?: boolean
          created_at?: string
          id?: string
          project_name?: never
          revision?: number
          trash_batch_id?: string | null
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          body?: NonNullable<Json>
          company_id?: string
          copied?: boolean
          created_at?: string
          id?: string
          project_name?: never
          revision?: number
          trash_batch_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "minutes_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "minutes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "minutes_trash_batch_id_fkey"
            columns: ["trash_batch_id"]
            isOneToOne: false
            referencedRelation: "trash_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      minutes_shares: {
        Row: {
          expires_at: string
          link_id: string
          minutes_id: string
          public: NonNullable<Json>
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          expires_at: string
          link_id?: string
          minutes_id: string
          public: NonNullable<Json>
          token: string
          updated_at: string
        }
        Update: {
          expires_at?: string
          link_id?: string
          minutes_id?: string
          public?: NonNullable<Json>
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "minutes_shares_minutes_id_fkey"
            columns: ["minutes_id"]
            isOneToOne: true
            referencedRelation: "minutes"
            referencedColumns: ["id"]
          },
        ]
      }
      minutes_tasks: {
        Row: {
          assignee: string
          content: string
          due: string
          id: string
          minutes_id: string
          position: number
          status: string
          status_changed_at: string | null
          status_changed_by: string | null
          status_version: number
        }
        ComputedFields: never
        Insert: {
          assignee: string
          content: string
          due: string
          id?: string
          minutes_id: string
          position: number
          status: string
          status_changed_at?: string | null
          status_changed_by?: string | null
          status_version?: number
        }
        Update: {
          assignee?: string
          content?: string
          due?: string
          id?: string
          minutes_id?: string
          position?: number
          status?: string
          status_changed_at?: string | null
          status_changed_by?: string | null
          status_version?: number
        }
        Relationships: [
          {
            foreignKeyName: "minutes_tasks_minutes_id_fkey"
            columns: ["minutes_id"]
            isOneToOne: false
            referencedRelation: "minutes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "minutes_tasks_status_changed_by_fkey"
            columns: ["status_changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          company_id: string
          created_at: string
          display_name: string | null
          id: string
          notifications_seen_at: string | null
          photo_id: string | null
          purge_at: string | null
          rejected_at: string | null
          requested_at: string
          reviewed_at: string | null
          reviewed_by: string | null
          role: string
          signup_name: string | null
          status: string
          user_id: string | null
          withdrawn_at: string | null
        }
        ComputedFields: never
        Insert: {
          company_id?: string
          created_at?: string
          display_name?: string | null
          id?: string
          notifications_seen_at?: string | null
          photo_id?: string | null
          purge_at?: string | null
          rejected_at?: string | null
          requested_at?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          role?: string
          signup_name?: string | null
          status?: string
          user_id?: string | null
          withdrawn_at?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          display_name?: string | null
          id?: string
          notifications_seen_at?: string | null
          photo_id?: string | null
          purge_at?: string | null
          rejected_at?: string | null
          requested_at?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          role?: string
          signup_name?: string | null
          status?: string
          user_id?: string | null
          withdrawn_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      project_folders: {
        Row: {
          company_id: string
          created_at: string
          name: string
          version: string
        }
        ComputedFields: never
        Insert: {
          company_id?: string
          created_at?: string
          name: string
          version?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          name?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_folders_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_items: {
        Row: {
          category: string
          continues_item: boolean
          days: number | null
          description: string
          excluded: boolean
          id: string
          manual_amount: number | null
          name: string
          note: string
          plan_id: string
          position: number
          quantity: number | null
          unit_price: number | null
        }
        ComputedFields: never
        Insert: {
          category?: string
          continues_item?: boolean
          days?: number | null
          description?: string
          excluded?: boolean
          id?: string
          manual_amount?: number | null
          name?: string
          note?: string
          plan_id: string
          position: number
          quantity?: number | null
          unit_price?: number | null
        }
        Update: {
          category?: string
          continues_item?: boolean
          days?: number | null
          description?: string
          excluded?: boolean
          id?: string
          manual_amount?: number | null
          name?: string
          note?: string
          plan_id?: string
          position?: number
          quantity?: number | null
          unit_price?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "quote_items_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "quote_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_plans: {
        Row: {
          id: string
          name: string
          position: number
          quote_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          name?: string
          position: number
          quote_id: string
        }
        Update: {
          id?: string
          name?: string
          position?: number
          quote_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_plans_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      quotes: {
        Row: {
          alias: string | null
          author_id: string | null
          client_name: string
          column_widths: Json | null
          company_id: string
          copied_title: string | null
          created_at: string
          document_number: string | null
          event_period: string
          id: string
          issue_date: string
          management_rate: number
          notice: string
          payment_terms: string
          profit_rate: number
          project_name: string | null
          revision: number
          rounding_unit: number
          share_token: string | null
          status: string
          supplier_image_ids: Json | null
          supplier_snapshot: Json | null
          title: string
          trash_batch_id: string | null
          updated_at: string
          valid_days: number
          venue: string
        }
        ComputedFields: never
        Insert: {
          alias?: string | null
          author_id?: string | null
          client_name?: string
          column_widths?: Json | null
          company_id?: string
          copied_title?: string | null
          created_at?: string
          document_number?: string | null
          event_period?: string
          id?: string
          issue_date?: string
          management_rate?: number
          notice?: string
          payment_terms?: string
          profit_rate?: number
          project_name?: never
          revision?: number
          rounding_unit?: number
          share_token?: string | null
          status?: string
          supplier_image_ids?: Json | null
          supplier_snapshot?: Json | null
          title?: string
          trash_batch_id?: string | null
          updated_at?: string
          valid_days?: number
          venue?: string
        }
        Update: {
          alias?: string | null
          author_id?: string | null
          client_name?: string
          column_widths?: Json | null
          company_id?: string
          copied_title?: string | null
          created_at?: string
          document_number?: string | null
          event_period?: string
          id?: string
          issue_date?: string
          management_rate?: number
          notice?: string
          payment_terms?: string
          profit_rate?: number
          project_name?: never
          revision?: number
          rounding_unit?: number
          share_token?: string | null
          status?: string
          supplier_image_ids?: Json | null
          supplier_snapshot?: Json | null
          title?: string
          trash_batch_id?: string | null
          updated_at?: string
          valid_days?: number
          venue?: string
        }
        Relationships: [
          {
            foreignKeyName: "quotes_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_trash_batch_fk"
            columns: ["trash_batch_id"]
            isOneToOne: false
            referencedRelation: "trash_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier: {
        Row: {
          address: string
          business_item: string
          business_number: string
          business_type: string
          company_id: string
          company_name: string
          fax: string
          id: number
          logo_id: string | null
          phone: string
          representative: string
          revision: number
          seal_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          business_item?: string
          business_number?: string
          business_type?: string
          company_id?: string
          company_name?: string
          fax?: string
          id?: number
          logo_id?: string | null
          phone?: string
          representative?: string
          revision?: number
          seal_id?: string | null
          updated_at?: string
        }
        Update: {
          address?: string
          business_item?: string
          business_number?: string
          business_type?: string
          company_id?: string
          company_name?: string
          fax?: string
          id?: number
          logo_id?: string | null
          phone?: string
          representative?: string
          revision?: number
          seal_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      trash_batches: {
        Row: {
          company_id: string
          deleted_at: string
          deleted_by: string | null
          folder_name: string | null
          id: string
          manual: boolean
        }
        ComputedFields: never
        Insert: {
          company_id?: string
          deleted_at?: string
          deleted_by?: string | null
          folder_name?: string | null
          id?: string
          manual?: boolean
        }
        Update: {
          company_id?: string
          deleted_at?: string
          deleted_by?: string | null
          folder_name?: string | null
          id?: string
          manual?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "trash_batches_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trash_batches_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      account_state: { Args: Record<PropertyKey, never>; Returns: Json }
      add_leave_adjustment: {
        Args: {
          p_applies_on: string
          p_days: number
          p_id: string
          p_member: string
          p_memo: string
        }
        Returns: Json
      }
      cancel_leave: { Args: { p_id: string }; Returns: Json }
      change_quote_alias: {
        Args: { p_alias: string; p_expected: string; p_id: string }
        Returns: Json
      }
      cleanup_ticket: { Args: Record<PropertyKey, never>; Returns: string }
      close_company: { Args: { p_name: string }; Returns: string }
      company_members: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          is_self: boolean
          name: string
          role: string
        }[]
      }
      confirm_recheck: { Args: { p_challenge: string }; Returns: boolean }
      create_folder: { Args: { p_name: string }; Returns: Json }
      create_invite: { Args: Record<PropertyKey, never>; Returns: Json }
      create_minutes_copy: { Args: { p_body: string }; Returns: Json }
      create_quote: { Args: Record<PropertyKey, never>; Returns: string }
      create_quote_copy: { Args: { p_body: Json }; Returns: Json }
      create_workspace: {
        Args: { p_company_name: string; p_kind: string; p_name: string }
        Returns: Json
      }
      customer_quote: { Args: { p_token: string }; Returns: Json }
      decide_leave: {
        Args: { p_approve: boolean; p_id: string }
        Returns: Json
      }
      delete_company_holiday: { Args: { p_id: number }; Returns: Json }
      delete_event: {
        Args: { p_id: string; p_revision: number }
        Returns: Json
      }
      delete_leave: { Args: { p_id: string }; Returns: Json }
      delete_leave_adjustment: { Args: { p_id: string }; Returns: Json }
      duplicate_minutes: { Args: { p_id: string }; Returns: string }
      duplicate_quote: { Args: { p_source: string }; Returns: string }
      editor_minutes: { Args: { p_id: string }; Returns: Json }
      editor_quote: { Args: { p_id: string }; Returns: Json }
      excel_export_wait: { Args: Record<PropertyKey, never>; Returns: number }
      finish_cleanup: { Args: { p_id: string }; Returns: undefined }
      invite_preview: { Args: { p_token: string }; Returns: string }
      invite_state: { Args: Record<PropertyKey, never>; Returns: Json }
      join_with_invite: {
        Args: { p_name: string; p_token: string }
        Returns: Json
      }
      leave_admin: { Args: { p_on?: string }; Returns: Json }
      leave_closed_company: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      leave_minutes: { Args: { p_tab: string }; Returns: undefined }
      leave_quote: { Args: { p_tab: string }; Returns: undefined }
      list_document_trash: {
        Args: Record<PropertyKey, never>
        Returns: {
          actor: string
          batch_id: string
          deleted_at: string
          folder_name: string
          manual: boolean
          minutes: Json
          quotes: Json
          server_now: string
        }[]
      }
      list_leaves: { Args: { p_from: string; p_to: string }; Returns: Json }
      list_minutes_rows: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          entry: Json
          id: string
          written_on: string
        }[]
      }
      list_quote_rows: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          entry: Json
          id: string
          issue_date: string
        }[]
      }
      list_schedule: { Args: { p_from: string; p_to: string }; Returns: Json }
      list_trash: {
        Args: Record<PropertyKey, never>
        Returns: {
          actor: string
          batch_id: string
          deleted_at: string
          folder_name: string
          manual: boolean
          minutes: Json
          quotes: Json
          server_now: string
        }[]
      }
      member_change: {
        Args: { p_action: string; p_id: string }
        Returns: string
      }
      member_directory: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          id: string
          name: string
          photo_id: string
          provider: string
          purge_at: string
          requested_at: string
          reviewed_at: string
          role: string
          signup_name: string
          status: string
        }[]
      }
      minutes_export_wait: { Args: { p_format: string }; Returns: number }
      move_to_trash: { Args: { p_target: Json }; Returns: Json }
      my_leave: { Args: { p_on?: string }; Returns: Json }
      my_notifications: { Args: never; Returns: Json }
      my_membership: { Args: Record<PropertyKey, never>; Returns: Json }
      open_new_minutes: {
        Args: { p_body: string; p_exclude: string[] }
        Returns: string
      }
      open_new_quote: { Args: { p_exclude: string[] }; Returns: string }
      profile_photo_path: { Args: { p_photo: string }; Returns: string }
      profile_photo_visible: { Args: { p_photo: string }; Returns: boolean }
      publish_quote: {
        Args: {
          p_body: Json
          p_id: string
          p_revision: number
          p_supplier_revision: number
        }
        Returns: Json
      }
      published_token: { Args: { p_id: string }; Returns: string }
      purge_trash: { Args: { p_selection: Json }; Returns: Json }
      quote_pdf_wait: { Args: { p_token: string }; Returns: number }
      record_login: { Args: Record<PropertyKey, never>; Returns: undefined }
      request_leave: { Args: { p_body: Json; p_id: string }; Returns: Json }
      restore_company: { Args: Record<PropertyKey, never>; Returns: string }
      restore_trash: { Args: { p_selection: Json }; Returns: Json }
      review_membership: {
        Args: { p_action: string; p_member_id: string }
        Returns: string
      }
      revoke_invite: { Args: Record<PropertyKey, never>; Returns: undefined }
      save_company_holiday: {
        Args: { p_day: string; p_name: string }
        Returns: Json
      }
      save_event: {
        Args: { p_body: Json; p_id: string; p_revision: number }
        Returns: Json
      }
      save_minutes: {
        Args: { p_body: string; p_id: string; p_revision: number }
        Returns: Json
      }
      save_profile: {
        Args: { p_name: string; p_photo: Json }
        Returns: undefined
      }
      save_quote: {
        Args: { p_body: Json; p_id: string; p_revision: number }
        Returns: Json
      }
      save_supplier: {
        Args: { p_fields: Json; p_images?: Json; p_revision: number }
        Returns: Json
      }
      see_notifications: {
        Args: { p_member: string; p_until: string }
        Returns: boolean
      }
      set_hire_date: {
        Args: { p_date?: string; p_member: string }
        Returns: Json
      }
      set_leave_settings: { Args: { p_body: Json }; Returns: Json }
      set_leave_total: {
        Args: { p_days: number; p_member: string; p_year: number }
        Returns: Json
      }
      set_minutes_task_status: {
        Args: { p_status: string; p_task: string; p_version: number }
        Returns: Json
      }
      set_quote_alias: {
        Args: { p_alias: string; p_id: string }
        Returns: boolean
      }
      share_minutes: {
        Args: {
          p_body: string
          p_id: string
          p_link?: string
          p_revision: number
        }
        Returns: Json
      }
      shared_minutes: { Args: { p_token: string }; Returns: Json }
      shared_minutes_pdf_wait: { Args: { p_token: string }; Returns: number }
      start_recheck: { Args: Record<PropertyKey, never>; Returns: string }
      take_cleanup: { Args: { p_token: string }; Returns: Json }
      team_members: {
        Args: Record<PropertyKey, never>
        Returns: {
          is_self: boolean
          name: string
          photo_id: string
          role: string
        }[]
      }
      trashed_minutes: {
        Args: { p_id: string }
        Returns: {
          batch_id: string
          is_folder: boolean
        }[]
      }
      trashed_quote: {
        Args: { p_id: string }
        Returns: {
          batch_id: string
          is_folder: boolean
        }[]
      }
      unpublish_quote: {
        Args: { p_id: string; p_revision: number }
        Returns: Json
      }
      unshare_minutes: { Args: { p_id: string; p_link: string }; Returns: Json }
      unused_supplier_images: {
        Args: Record<PropertyKey, never>
        Returns: {
          path: string
        }[]
      }
      watch_minutes: { Args: { p_id: string; p_tab: string }; Returns: Json }
      watch_quote: { Args: { p_id: string; p_tab: string }; Returns: Json }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

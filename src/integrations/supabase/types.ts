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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      admin_login_attempts: {
        Row: {
          at: string
          id: number
          ip: string | null
          ok: boolean
        }
        Insert: {
          at?: string
          id?: number
          ip?: string | null
          ok: boolean
        }
        Update: {
          at?: string
          id?: number
          ip?: string | null
          ok?: boolean
        }
        Relationships: []
      }
      advisors: {
        Row: {
          code_registered_at: string | null
          code_status: string
          commission_share: number | null
          created_at: string
          creator_code: string | null
          email: string | null
          id: string
          ig_username: string | null
          last_active_at: string | null
          last_portal_at: string | null
          name: string
          notes: string | null
          onboarded_at: string | null
          phone: string | null
          prospect_id: string | null
          status: string
          university_id: string | null
          user_id: string | null
          username: string | null
        }
        Insert: {
          code_registered_at?: string | null
          code_status?: string
          commission_share?: number | null
          created_at?: string
          creator_code?: string | null
          email?: string | null
          id?: string
          ig_username?: string | null
          last_active_at?: string | null
          last_portal_at?: string | null
          name: string
          notes?: string | null
          onboarded_at?: string | null
          phone?: string | null
          prospect_id?: string | null
          status?: string
          university_id?: string | null
          user_id?: string | null
          username?: string | null
        }
        Update: {
          code_registered_at?: string | null
          code_status?: string
          commission_share?: number | null
          created_at?: string
          creator_code?: string | null
          email?: string | null
          id?: string
          ig_username?: string | null
          last_active_at?: string | null
          last_portal_at?: string | null
          name?: string
          notes?: string | null
          onboarded_at?: string | null
          phone?: string | null
          prospect_id?: string | null
          status?: string
          university_id?: string | null
          user_id?: string | null
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "advisors_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "advisors_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
      ambassador_posts: {
        Row: {
          advisor_id: string
          created_at: string
          id: string
          item: string
          posted_on: string
        }
        Insert: {
          advisor_id?: string
          created_at?: string
          id?: string
          item?: string
          posted_on: string
        }
        Update: {
          advisor_id?: string
          created_at?: string
          id?: string
          item?: string
          posted_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "ambassador_posts_advisor_id_fkey"
            columns: ["advisor_id"]
            isOneToOne: false
            referencedRelation: "advisors"
            referencedColumns: ["id"]
          },
        ]
      }
      ambassador_question_messages: {
        Row: {
          created_at: string
          id: string
          thread_id: string
          ui_message: Json
        }
        Insert: {
          created_at?: string
          id?: string
          thread_id: string
          ui_message: Json
        }
        Update: {
          created_at?: string
          id?: string
          thread_id?: string
          ui_message?: Json
        }
        Relationships: [
          {
            foreignKeyName: "ambassador_question_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "ambassador_question_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      ambassador_question_threads: {
        Row: {
          created_at: string
          generation_id: string | null
          generation_started_at: string | null
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          generation_id?: string | null
          generation_started_at?: string | null
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          generation_id?: string | null
          generation_started_at?: string | null
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      assistant_messages: {
        Row: {
          body: string
          created_at: string
          created_by: string | null
          id: string
          plan_id: string | null
          role: string
          thread_id: string
        }
        Insert: {
          body: string
          created_at?: string
          created_by?: string | null
          id?: string
          plan_id?: string | null
          role: string
          thread_id?: string
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string | null
          id?: string
          plan_id?: string | null
          role?: string
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assistant_messages_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "assistant_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      assistant_plans: {
        Row: {
          created_at: string
          created_by: string | null
          finished_at: string | null
          id: string
          result: string | null
          status: Database["public"]["Enums"]["plan_status"]
          steps: Json
          summary: string
          thread_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          finished_at?: string | null
          id?: string
          result?: string | null
          status?: Database["public"]["Enums"]["plan_status"]
          steps?: Json
          summary: string
          thread_id?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          finished_at?: string | null
          id?: string
          result?: string | null
          status?: Database["public"]["Enums"]["plan_status"]
          steps?: Json
          summary?: string
          thread_id?: string
        }
        Relationships: []
      }
      concierge_fact_history: {
        Row: {
          after: Json | null
          before: Json | null
          changed_at: string
          changed_by: string | null
          id: string
          key: string
          kind: string
        }
        Insert: {
          after?: Json | null
          before?: Json | null
          changed_at?: string
          changed_by?: string | null
          id?: string
          key: string
          kind: string
        }
        Update: {
          after?: Json | null
          before?: Json | null
          changed_at?: string
          changed_by?: string | null
          id?: string
          key?: string
          kind?: string
        }
        Relationships: []
      }
      concierge_facts: {
        Row: {
          body: string
          key: string
          label: string
          sort: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          body: string
          key: string
          label: string
          sort?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          body?: string
          key?: string
          label?: string
          sort?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      concierge_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          meta: Json
          role: string
          thread_id: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          meta?: Json
          role: string
          thread_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          meta?: Json
          role?: string
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "concierge_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "concierge_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      concierge_threads: {
        Row: {
          advisor_id: string | null
          concluded_at: string | null
          created_at: string
          id: string
          last_message_at: string | null
          message_count: number
          mode: string
          status: string
          title: string | null
          user_id: string
        }
        Insert: {
          advisor_id?: string | null
          concluded_at?: string | null
          created_at?: string
          id?: string
          last_message_at?: string | null
          message_count?: number
          mode: string
          status?: string
          title?: string | null
          user_id: string
        }
        Update: {
          advisor_id?: string | null
          concluded_at?: string | null
          created_at?: string
          id?: string
          last_message_at?: string | null
          message_count?: number
          mode?: string
          status?: string
          title?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "concierge_threads_advisor_id_fkey"
            columns: ["advisor_id"]
            isOneToOne: false
            referencedRelation: "advisors"
            referencedColumns: ["id"]
          },
        ]
      }
      concierge_trips: {
        Row: {
          active: boolean
          aliases: string | null
          best_for: string | null
          highlights: string | null
          label: string
          notes: string | null
          route_note: string | null
          slug: string
          sort: number
          tease_note: string | null
          tease_only: boolean
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          active?: boolean
          aliases?: string | null
          best_for?: string | null
          highlights?: string | null
          label: string
          notes?: string | null
          route_note?: string | null
          slug: string
          sort?: number
          tease_note?: string | null
          tease_only?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          aliases?: string | null
          best_for?: string | null
          highlights?: string | null
          label?: string
          notes?: string | null
          route_note?: string | null
          slug?: string
          sort?: number
          tease_note?: string | null
          tease_only?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      content_trends: {
        Row: {
          id: string
          items: Json
          published_at: string
          published_by: string | null
        }
        Insert: {
          id?: string
          items?: Json
          published_at?: string
          published_by?: string | null
        }
        Update: {
          id?: string
          items?: Json
          published_at?: string
          published_by?: string | null
        }
        Relationships: []
      }
      conversations: {
        Row: {
          archived: boolean
          created_at: string
          id: string
          ig_thread_id: string
          ig_user_id: string | null
          ig_username: string | null
          intent: Database["public"]["Enums"]["message_intent"] | null
          last_direction: string | null
          last_message_at: string | null
          needs_human: boolean
          prospect_id: string | null
          unread: boolean
        }
        Insert: {
          archived?: boolean
          created_at?: string
          id?: string
          ig_thread_id: string
          ig_user_id?: string | null
          ig_username?: string | null
          intent?: Database["public"]["Enums"]["message_intent"] | null
          last_direction?: string | null
          last_message_at?: string | null
          needs_human?: boolean
          prospect_id?: string | null
          unread?: boolean
        }
        Update: {
          archived?: boolean
          created_at?: string
          id?: string
          ig_thread_id?: string
          ig_user_id?: string | null
          ig_username?: string | null
          intent?: Database["public"]["Enums"]["message_intent"] | null
          last_direction?: string | null
          last_message_at?: string | null
          needs_human?: boolean
          prospect_id?: string | null
          unread?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "conversations_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_queue: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          body: string
          created_at: string
          error: string | null
          id: string
          ig_item_id: string | null
          ig_thread_id: string | null
          kind: Database["public"]["Enums"]["dm_kind"]
          model: string | null
          prospect_id: string
          scheduled_after: string | null
          sent_at: string | null
          status: Database["public"]["Enums"]["dm_status"]
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          body: string
          created_at?: string
          error?: string | null
          id?: string
          ig_item_id?: string | null
          ig_thread_id?: string | null
          kind?: Database["public"]["Enums"]["dm_kind"]
          model?: string | null
          prospect_id: string
          scheduled_after?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["dm_status"]
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          body?: string
          created_at?: string
          error?: string | null
          id?: string
          ig_item_id?: string | null
          ig_thread_id?: string | null
          kind?: Database["public"]["Enums"]["dm_kind"]
          model?: string | null
          prospect_id?: string
          scheduled_after?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["dm_status"]
        }
        Relationships: [
          {
            foreignKeyName: "dm_queue_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      draws: {
        Row: {
          confirmed_at: string | null
          created_at: string
          drawn_by: string | null
          id: string
          kind: string
          note: string | null
          period: string
          prize: string
          seed: string
          snapshot: Json
          status: string
          total_entries: number
          university_id: string | null
          winner_id: string
        }
        Insert: {
          confirmed_at?: string | null
          created_at?: string
          drawn_by?: string | null
          id?: string
          kind: string
          note?: string | null
          period: string
          prize: string
          seed: string
          snapshot: Json
          status?: string
          total_entries: number
          university_id?: string | null
          winner_id: string
        }
        Update: {
          confirmed_at?: string | null
          created_at?: string
          drawn_by?: string | null
          id?: string
          kind?: string
          note?: string | null
          period?: string
          prize?: string
          seed?: string
          snapshot?: Json
          status?: string
          total_entries?: number
          university_id?: string | null
          winner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "draws_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "draws_winner_id_fkey"
            columns: ["winner_id"]
            isOneToOne: false
            referencedRelation: "entrants"
            referencedColumns: ["id"]
          },
        ]
      }
      engine_pairings: {
        Row: {
          code_hash: string
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          machine: string | null
          used_at: string | null
        }
        Insert: {
          code_hash: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          machine?: string | null
          used_at?: string | null
        }
        Update: {
          code_hash?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          machine?: string | null
          used_at?: string | null
        }
        Relationships: []
      }
      engine_requests: {
        Row: {
          code: string | null
          created_at: string
          created_by: string | null
          id: string
          kind: string
          message: string | null
          payload: string | null
          result: Json
          status: string
          updated_at: string
        }
        Insert: {
          code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          message?: string | null
          payload?: string | null
          result?: Json
          status?: string
          updated_at?: string
        }
        Update: {
          code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          message?: string | null
          payload?: string | null
          result?: Json
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      engine_status: {
        Row: {
          id: number
          ig_connected_at: string | null
          ig_username: string | null
          last_seen_at: string | null
          machine: string | null
          paired_at: string | null
          proxy_checked_at: string | null
          proxy_ip: string | null
          proxy_label: string | null
          proxy_place: string | null
          public_key: string | null
          version: string | null
        }
        Insert: {
          id?: number
          ig_connected_at?: string | null
          ig_username?: string | null
          last_seen_at?: string | null
          machine?: string | null
          paired_at?: string | null
          proxy_checked_at?: string | null
          proxy_ip?: string | null
          proxy_label?: string | null
          proxy_place?: string | null
          public_key?: string | null
          version?: string | null
        }
        Update: {
          id?: number
          ig_connected_at?: string | null
          ig_username?: string | null
          last_seen_at?: string | null
          machine?: string | null
          paired_at?: string | null
          proxy_checked_at?: string | null
          proxy_ip?: string | null
          proxy_label?: string | null
          proxy_place?: string | null
          public_key?: string | null
          version?: string | null
        }
        Relationships: []
      }
      entrants: {
        Row: {
          created_at: string
          declared_follow: boolean
          email: string | null
          email_normalised: string | null
          entered_at: string | null
          first_name: string | null
          follow_verified: boolean
          id: string
          instagram_handle: string | null
          ip: string | null
          last_name: string | null
          messaged_at: string | null
          over18: boolean
          pack_emailed_at: string | null
          referral_code: string | null
          referred_by: string | null
          source: string | null
          token: string
          trip_emailed_at: string | null
          trip_emails_off: boolean
          trip_emails_sent: number
          trip_viewed_at: string | null
          university_id: string
          user_agent: string | null
          welcome_emailed_at: string | null
          whatsapp: string | null
          whatsapp_consent: boolean
        }
        Insert: {
          created_at?: string
          declared_follow?: boolean
          email?: string | null
          email_normalised?: string | null
          entered_at?: string | null
          first_name?: string | null
          follow_verified?: boolean
          id?: string
          instagram_handle?: string | null
          ip?: string | null
          last_name?: string | null
          messaged_at?: string | null
          over18?: boolean
          pack_emailed_at?: string | null
          referral_code?: string | null
          referred_by?: string | null
          source?: string | null
          token: string
          trip_emailed_at?: string | null
          trip_emails_off?: boolean
          trip_emails_sent?: number
          trip_viewed_at?: string | null
          university_id: string
          user_agent?: string | null
          welcome_emailed_at?: string | null
          whatsapp?: string | null
          whatsapp_consent?: boolean
        }
        Update: {
          created_at?: string
          declared_follow?: boolean
          email?: string | null
          email_normalised?: string | null
          entered_at?: string | null
          first_name?: string | null
          follow_verified?: boolean
          id?: string
          instagram_handle?: string | null
          ip?: string | null
          last_name?: string | null
          messaged_at?: string | null
          over18?: boolean
          pack_emailed_at?: string | null
          referral_code?: string | null
          referred_by?: string | null
          source?: string | null
          token?: string
          trip_emailed_at?: string | null
          trip_emails_off?: boolean
          trip_emails_sent?: number
          trip_viewed_at?: string | null
          university_id?: string
          user_agent?: string | null
          welcome_emailed_at?: string | null
          whatsapp?: string | null
          whatsapp_consent?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "entrants_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "entrants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entrants_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
      entries: {
        Row: {
          count: number
          created_at: string
          draw_month: string
          entrant_id: string
          id: string
          referral_id: string | null
          source: string
          term: string
          voided_at: string | null
        }
        Insert: {
          count: number
          created_at?: string
          draw_month: string
          entrant_id: string
          id?: string
          referral_id?: string | null
          source: string
          term: string
          voided_at?: string | null
        }
        Update: {
          count?: number
          created_at?: string
          draw_month?: string
          entrant_id?: string
          id?: string
          referral_id?: string | null
          source?: string
          term?: string
          voided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "entries_entrant_id_fkey"
            columns: ["entrant_id"]
            isOneToOne: false
            referencedRelation: "entrants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entries_referral_id_fkey"
            columns: ["referral_id"]
            isOneToOne: false
            referencedRelation: "referrals"
            referencedColumns: ["id"]
          },
        ]
      }
      ig_accounts: {
        Row: {
          cooldown_until: string | null
          created_at: string
          daily_cap: number
          id: string
          last_seen_at: string | null
          last_sent_at: string | null
          send_window_end: string
          send_window_start: string
          sent_today: number
          sent_today_date: string | null
          status: Database["public"]["Enums"]["account_status"]
          status_reason: string | null
          timezone: string
          username: string
          warmup_started_at: string | null
        }
        Insert: {
          cooldown_until?: string | null
          created_at?: string
          daily_cap?: number
          id?: string
          last_seen_at?: string | null
          last_sent_at?: string | null
          send_window_end?: string
          send_window_start?: string
          sent_today?: number
          sent_today_date?: string | null
          status?: Database["public"]["Enums"]["account_status"]
          status_reason?: string | null
          timezone?: string
          username: string
          warmup_started_at?: string | null
        }
        Update: {
          cooldown_until?: string | null
          created_at?: string
          daily_cap?: number
          id?: string
          last_seen_at?: string | null
          last_sent_at?: string | null
          send_window_end?: string
          send_window_start?: string
          sent_today?: number
          sent_today_date?: string | null
          status?: Database["public"]["Enums"]["account_status"]
          status_reason?: string | null
          timezone?: string
          username?: string
          warmup_started_at?: string | null
        }
        Relationships: []
      }
      integration_keys: {
        Row: {
          name: string
          updated_at: string
          value: string
        }
        Insert: {
          name: string
          updated_at?: string
          value: string
        }
        Update: {
          name?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      jobs: {
        Row: {
          created_at: string
          finished_at: string | null
          id: string
          kind: Database["public"]["Enums"]["job_kind"]
          log: Json
          params: Json
          requested_by: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["job_status"]
          summary: string | null
        }
        Insert: {
          created_at?: string
          finished_at?: string | null
          id?: string
          kind: Database["public"]["Enums"]["job_kind"]
          log?: Json
          params?: Json
          requested_by?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          summary?: string | null
        }
        Update: {
          created_at?: string
          finished_at?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["job_kind"]
          log?: Json
          params?: Json
          requested_by?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          summary?: string | null
        }
        Relationships: []
      }
      leads: {
        Row: {
          advisor_id: string | null
          answer: string | null
          answered_at: string | null
          booking_link: string | null
          budget: string | null
          contact: string | null
          contact_consent: boolean
          created_at: string
          group_size: string | null
          id: string
          interested_in: string | null
          kind: string
          name: string | null
          notes: string | null
          question: string | null
          status: string
          thread_id: string | null
          told_them: string | null
          travel_window: string | null
          university: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          advisor_id?: string | null
          answer?: string | null
          answered_at?: string | null
          booking_link?: string | null
          budget?: string | null
          contact?: string | null
          contact_consent?: boolean
          created_at?: string
          group_size?: string | null
          id?: string
          interested_in?: string | null
          kind?: string
          name?: string | null
          notes?: string | null
          question?: string | null
          status?: string
          thread_id?: string | null
          told_them?: string | null
          travel_window?: string | null
          university?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          advisor_id?: string | null
          answer?: string | null
          answered_at?: string | null
          booking_link?: string | null
          budget?: string | null
          contact?: string | null
          contact_consent?: boolean
          created_at?: string
          group_size?: string | null
          id?: string
          interested_in?: string | null
          kind?: string
          name?: string | null
          notes?: string | null
          question?: string | null
          status?: string
          thread_id?: string | null
          told_them?: string | null
          travel_window?: string | null
          university?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_advisor_id_fkey"
            columns: ["advisor_id"]
            isOneToOne: false
            referencedRelation: "advisors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "concierge_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_pushes: {
        Row: {
          created_at: string
          destination: string | null
          ends_on: string | null
          id: string
          item: string
          kind: string
          note: string
          sort: number
          starts_on: string
          title: string
        }
        Insert: {
          created_at?: string
          destination?: string | null
          ends_on?: string | null
          id?: string
          item: string
          kind: string
          note?: string
          sort?: number
          starts_on?: string
          title: string
        }
        Update: {
          created_at?: string
          destination?: string | null
          ends_on?: string | null
          id?: string
          item?: string
          kind?: string
          note?: string
          sort?: number
          starts_on?: string
          title?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          body: string | null
          conversation_id: string
          created_at: string
          direction: string
          id: string
          ig_item_id: string
          intent: Database["public"]["Enums"]["message_intent"] | null
          item_type: string | null
          raw: Json | null
          sent_at: string
        }
        Insert: {
          body?: string | null
          conversation_id: string
          created_at?: string
          direction: string
          id?: string
          ig_item_id: string
          intent?: Database["public"]["Enums"]["message_intent"] | null
          item_type?: string | null
          raw?: Json | null
          sent_at: string
        }
        Update: {
          body?: string | null
          conversation_id?: string
          created_at?: string
          direction?: string
          id?: string
          ig_item_id?: string
          intent?: Database["public"]["Enums"]["message_intent"] | null
          item_type?: string | null
          raw?: Json | null
          sent_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          advisor_id: string | null
          created_at: string
          role: string
          tours_seen: Json
          user_id: string
        }
        Insert: {
          advisor_id?: string | null
          created_at?: string
          role?: string
          tours_seen?: Json
          user_id: string
        }
        Update: {
          advisor_id?: string | null
          created_at?: string
          role?: string
          tours_seen?: Json
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_advisor_id_fkey"
            columns: ["advisor_id"]
            isOneToOne: false
            referencedRelation: "advisors"
            referencedColumns: ["id"]
          },
        ]
      }
      prospects: {
        Row: {
          bio: string | null
          created_at: string
          external_url: string | null
          fit: Database["public"]["Enums"]["fit_level"] | null
          fit_reason: string | null
          followers: number | null
          following: number | null
          full_name: string | null
          id: string
          ig_user_id: string | null
          ig_username: string | null
          is_private: boolean
          is_verified: boolean
          last_synced_at: string | null
          opt_out: boolean
          platform: string
          posts: number | null
          profile_pic_url: string | null
          signals: Json
          source: string | null
          source_detail: string | null
          stage: Database["public"]["Enums"]["prospect_stage"]
          tiktok_followers: number | null
          tiktok_username: string | null
          university_id: string | null
          updated_at: string
        }
        Insert: {
          bio?: string | null
          created_at?: string
          external_url?: string | null
          fit?: Database["public"]["Enums"]["fit_level"] | null
          fit_reason?: string | null
          followers?: number | null
          following?: number | null
          full_name?: string | null
          id?: string
          ig_user_id?: string | null
          ig_username?: string | null
          is_private?: boolean
          is_verified?: boolean
          last_synced_at?: string | null
          opt_out?: boolean
          platform?: string
          posts?: number | null
          profile_pic_url?: string | null
          signals?: Json
          source?: string | null
          source_detail?: string | null
          stage?: Database["public"]["Enums"]["prospect_stage"]
          tiktok_followers?: number | null
          tiktok_username?: string | null
          university_id?: string | null
          updated_at?: string
        }
        Update: {
          bio?: string | null
          created_at?: string
          external_url?: string | null
          fit?: Database["public"]["Enums"]["fit_level"] | null
          fit_reason?: string | null
          followers?: number | null
          following?: number | null
          full_name?: string | null
          id?: string
          ig_user_id?: string | null
          ig_username?: string | null
          is_private?: boolean
          is_verified?: boolean
          last_synced_at?: string | null
          opt_out?: boolean
          platform?: string
          posts?: number | null
          profile_pic_url?: string | null
          signals?: Json
          source?: string | null
          source_detail?: string | null
          stage?: Database["public"]["Enums"]["prospect_stage"]
          tiktok_followers?: number | null
          tiktok_username?: string | null
          university_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "prospects_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
      referrals: {
        Row: {
          confirmed_at: string | null
          created_at: string
          id: string
          kind: string
          referee_id: string
          referrer_id: string
          status: string
        }
        Insert: {
          confirmed_at?: string | null
          created_at?: string
          id?: string
          kind: string
          referee_id: string
          referrer_id: string
          status?: string
        }
        Update: {
          confirmed_at?: string | null
          created_at?: string
          id?: string
          kind?: string
          referee_id?: string
          referrer_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "referrals_referee_id_fkey"
            columns: ["referee_id"]
            isOneToOne: false
            referencedRelation: "entrants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "entrants"
            referencedColumns: ["id"]
          },
        ]
      }
      settings: {
        Row: {
          key: string
          updated_at: string
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          value: Json
        }
        Update: {
          key?: string
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
      trip_bookings: {
        Row: {
          created_at: string
          crew_emailed_at: string | null
          deposit_paid_at: string | null
          entrant_id: string
          friend_discount_pence: number
          id: string
          nudged_at: string | null
          plan: string
          referred_by_booking_id: string | null
          referrer_discount_pence: number
          refund_reason: string | null
          refunded_pence: number
          status: string
          stripe_checkout_session_id: string | null
          stripe_customer_id: string | null
          stripe_payment_method_id: string | null
          total_pence: number
          university_id: string
        }
        Insert: {
          created_at?: string
          crew_emailed_at?: string | null
          deposit_paid_at?: string | null
          entrant_id: string
          friend_discount_pence?: number
          id?: string
          nudged_at?: string | null
          plan: string
          referred_by_booking_id?: string | null
          referrer_discount_pence?: number
          refund_reason?: string | null
          refunded_pence?: number
          status?: string
          stripe_checkout_session_id?: string | null
          stripe_customer_id?: string | null
          stripe_payment_method_id?: string | null
          total_pence: number
          university_id: string
        }
        Update: {
          created_at?: string
          crew_emailed_at?: string | null
          deposit_paid_at?: string | null
          entrant_id?: string
          friend_discount_pence?: number
          id?: string
          nudged_at?: string | null
          plan?: string
          referred_by_booking_id?: string | null
          referrer_discount_pence?: number
          refund_reason?: string | null
          refunded_pence?: number
          status?: string
          stripe_checkout_session_id?: string | null
          stripe_customer_id?: string | null
          stripe_payment_method_id?: string | null
          total_pence?: number
          university_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_bookings_entrant_id_fkey"
            columns: ["entrant_id"]
            isOneToOne: false
            referencedRelation: "entrants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_bookings_referred_by_booking_id_fkey"
            columns: ["referred_by_booking_id"]
            isOneToOne: false
            referencedRelation: "trip_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_bookings_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_commissions: {
        Row: {
          advisor_id: string
          amount_usd: number
          booking_id: string
          earned_at: string
          id: string
          paid_at: string | null
          status: string
          university_id: string
          voided_at: string | null
        }
        Insert: {
          advisor_id: string
          amount_usd: number
          booking_id: string
          earned_at?: string
          id?: string
          paid_at?: string | null
          status?: string
          university_id: string
          voided_at?: string | null
        }
        Update: {
          advisor_id?: string
          amount_usd?: number
          booking_id?: string
          earned_at?: string
          id?: string
          paid_at?: string | null
          status?: string
          university_id?: string
          voided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trip_commissions_advisor_id_fkey"
            columns: ["advisor_id"]
            isOneToOne: false
            referencedRelation: "advisors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_commissions_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "trip_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_commissions_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_payments: {
        Row: {
          amount_pence: number
          attempts: number
          booking_id: string
          created_at: string
          due_date: string
          id: string
          kind: string
          last_error: string | null
          paid_at: string | null
          status: string
          stripe_payment_intent_id: string | null
        }
        Insert: {
          amount_pence: number
          attempts?: number
          booking_id: string
          created_at?: string
          due_date: string
          id?: string
          kind: string
          last_error?: string | null
          paid_at?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
        }
        Update: {
          amount_pence?: number
          attempts?: number
          booking_id?: string
          created_at?: string
          due_date?: string
          id?: string
          kind?: string
          last_error?: string | null
          paid_at?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trip_payments_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "trip_bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      universities: {
        Row: {
          city: string | null
          country: string
          created_at: string
          departure_date: string | null
          destination: string | null
          flights_included: boolean
          giveaway_live: boolean
          giveaway_opened_at: string | null
          hard_cap: number
          hard_cap_released: boolean
          hashtags: string[]
          id: string
          ig_handles: string[]
          itinerary_key: string | null
          location_query: string | null
          name: string
          notes: string | null
          price_pence: number | null
          reserved_spots: number
          return_date: string | null
          route: string | null
          short_name: string | null
          slug: string | null
          society_directory_url: string | null
          soft_cap: number
          target_advisors: number
          trip_ambassador_id: string | null
          trip_days: number | null
          trip_live: boolean
        }
        Insert: {
          city?: string | null
          country: string
          created_at?: string
          departure_date?: string | null
          destination?: string | null
          flights_included?: boolean
          giveaway_live?: boolean
          giveaway_opened_at?: string | null
          hard_cap?: number
          hard_cap_released?: boolean
          hashtags?: string[]
          id?: string
          ig_handles?: string[]
          itinerary_key?: string | null
          location_query?: string | null
          name: string
          notes?: string | null
          price_pence?: number | null
          reserved_spots?: number
          return_date?: string | null
          route?: string | null
          short_name?: string | null
          slug?: string | null
          society_directory_url?: string | null
          soft_cap?: number
          target_advisors?: number
          trip_ambassador_id?: string | null
          trip_days?: number | null
          trip_live?: boolean
        }
        Update: {
          city?: string | null
          country?: string
          created_at?: string
          departure_date?: string | null
          destination?: string | null
          flights_included?: boolean
          giveaway_live?: boolean
          giveaway_opened_at?: string | null
          hard_cap?: number
          hard_cap_released?: boolean
          hashtags?: string[]
          id?: string
          ig_handles?: string[]
          itinerary_key?: string | null
          location_query?: string | null
          name?: string
          notes?: string | null
          price_pence?: number | null
          reserved_spots?: number
          return_date?: string | null
          route?: string | null
          short_name?: string | null
          slug?: string | null
          society_directory_url?: string | null
          soft_cap?: number
          target_advisors?: number
          trip_ambassador_id?: string | null
          trip_days?: number | null
          trip_live?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "universities_trip_ambassador_id_fkey"
            columns: ["trip_ambassador_id"]
            isOneToOne: false
            referencedRelation: "advisors"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      ambassador_commissions: {
        Args: { advisor?: string }
        Returns: {
          amount_usd: number
          earned_at: string
          id: string
          paid_at: string
          paid_pence: number
          price_pence: number
          status: string
        }[]
      }
      ambassador_giveaway: { Args: { uni: string }; Returns: Json }
      ambassador_league: { Args: { me?: string }; Returns: Json }
      ambassador_sign_ins: {
        Args: never
        Returns: {
          advisor_id: string
          last_portal_at: string
          last_sign_in_at: string
        }[]
      }
      giveaway_leaders: {
        Args: { lim?: number; term_key: string; uni: string }
        Returns: {
          entrant_id: string
          mates: number
        }[]
      }
      giveaway_source_counts: {
        Args: { uni?: string }
        Returns: {
          entrants: number
          source: string
        }[]
      }
      giveaway_uni_counts: {
        Args: { since: string }
        Returns: {
          entrants: number
          this_week: number
          to_message: number
          university_id: string
        }[]
      }
      is_team: { Args: never; Returns: boolean }
      mark_tour_seen: {
        Args: { seen?: boolean; tour: string }
        Returns: undefined
      }
      my_advisor_id: { Args: never; Returns: string }
      my_university_id: { Args: never; Returns: string }
      purge_concierge_transcripts: { Args: never; Returns: number }
      touch_portal_visit: { Args: never; Returns: undefined }
      trip_leaders: {
        Args: { lim?: number; uni: string }
        Returns: {
          entrant_id: string
          mates: number
        }[]
      }
    }
    Enums: {
      account_status: "active" | "paused" | "cooldown" | "logged_out"
      dm_kind: "opener" | "followup" | "reply"
      dm_status:
        | "draft"
        | "approved"
        | "sending"
        | "sent"
        | "failed"
        | "cancelled"
      fit_level: "strong" | "good" | "possible" | "no"
      job_kind: "source" | "draft_openers" | "sync"
      job_status: "queued" | "running" | "done" | "failed" | "cancelled"
      message_intent:
        | "interested"
        | "question"
        | "not_interested"
        | "other"
        | "needs_human"
      plan_status:
        | "proposed"
        | "confirmed"
        | "running"
        | "done"
        | "failed"
        | "discarded"
      prospect_stage:
        | "sourced"
        | "qualified"
        | "queued"
        | "sent"
        | "replied"
        | "interested"
        | "applied"
        | "onboarded"
        | "active"
        | "declined"
        | "unreachable"
        | "opted_out"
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
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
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
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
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
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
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
    Enums: {
      account_status: ["active", "paused", "cooldown", "logged_out"],
      dm_kind: ["opener", "followup", "reply"],
      dm_status: [
        "draft",
        "approved",
        "sending",
        "sent",
        "failed",
        "cancelled",
      ],
      fit_level: ["strong", "good", "possible", "no"],
      job_kind: ["source", "draft_openers", "sync"],
      job_status: ["queued", "running", "done", "failed", "cancelled"],
      message_intent: [
        "interested",
        "question",
        "not_interested",
        "other",
        "needs_human",
      ],
      plan_status: [
        "proposed",
        "confirmed",
        "running",
        "done",
        "failed",
        "discarded",
      ],
      prospect_stage: [
        "sourced",
        "qualified",
        "queued",
        "sent",
        "replied",
        "interested",
        "applied",
        "onboarded",
        "active",
        "declined",
        "unreachable",
        "opted_out",
      ],
    },
  },
} as const

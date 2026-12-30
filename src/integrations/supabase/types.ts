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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      audience_events: {
        Row: {
          channel_id: string | null
          city: string | null
          country: string | null
          created_at: string
          creator_id: string | null
          id: string
          kind: string
          platform: string | null
          service: string | null
          session_id: string | null
          target_type: string
          title_id: string | null
        }
        ComputedFields: never
        Insert: {
          channel_id?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          creator_id?: string | null
          id?: string
          kind: string
          platform?: string | null
          service?: string | null
          session_id?: string | null
          target_type: string
          title_id?: string | null
        }
        Update: {
          channel_id?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          creator_id?: string | null
          id?: string
          kind?: string
          platform?: string | null
          service?: string | null
          session_id?: string | null
          target_type?: string
          title_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audience_events_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "cms_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audience_events_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "public_channels"
            referencedColumns: ["id"]
          },
        ]
      }
      audience_limits: {
        Row: {
          action: string
          hits: number
          period: string
          visitor: string
        }
        ComputedFields: never
        Insert: {
          action: string
          hits?: number
          period: string
          visitor: string
        }
        Update: {
          action?: string
          hits?: number
          period?: string
          visitor?: string
        }
        Relationships: []
      }
      audience_secret: {
        Row: {
          id: boolean
          secret: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          secret?: string
        }
        Update: {
          id?: boolean
          secret?: string
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string
          actor_email: string | null
          actor_id: string | null
          created_at: string
          id: string
          ip_address: string | null
          metadata: NonNullable<Json>
          resource_id: string | null
          resource_type: string | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_email?: string | null
          actor_id?: string | null
          created_at?: string
          id?: string
          ip_address?: string | null
          metadata?: NonNullable<Json>
          resource_id?: string | null
          resource_type?: string | null
          user_agent?: string | null
        }
        Update: {
          action?: string
          actor_email?: string | null
          actor_id?: string | null
          created_at?: string
          id?: string
          ip_address?: string | null
          metadata?: NonNullable<Json>
          resource_id?: string | null
          resource_type?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
      billing_cards: {
        Row: {
          label: string | null
          sandbox: boolean
          token_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          label?: string | null
          sandbox: boolean
          token_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          label?: string | null
          sandbox?: boolean
          token_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      billing_google_purchases: {
        Row: {
          auto_renew: boolean
          created_at: string
          expires_at: string
          plan_id: string
          sandbox: boolean
          token_hash: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auto_renew?: boolean
          created_at?: string
          expires_at: string
          plan_id: string
          sandbox?: boolean
          token_hash: string
          updated_at?: string
          user_id: string
        }
        Update: {
          auto_renew?: boolean
          created_at?: string
          expires_at?: string
          plan_id?: string
          sandbox?: boolean
          token_hash?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_google_purchases_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "billing_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_orders: {
        Row: {
          amount_minor: number
          checkout_expires_at: string
          checkout_url: string | null
          created_at: string
          currency: string
          decided_at: string | null
          decided_by: string | null
          decline_reason: string | null
          fee_minor: number | null
          id: string
          kind: string
          months: number
          paid_at: string | null
          payer_kingschat: string | null
          payer_name: string | null
          period_end: string | null
          period_start: string | null
          plan_id: string
          proof_hash: string | null
          proof_path: string | null
          provider: string
          provider_ref: string | null
          reference: string
          refund_reason: string | null
          refunded_at: string | null
          refunded_by: string | null
          renewal_consent_at: string | null
          renews: boolean
          renews_from: string | null
          sandbox: boolean
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          checkout_expires_at?: string
          checkout_url?: string | null
          created_at?: string
          currency: string
          decided_at?: string | null
          decided_by?: string | null
          decline_reason?: string | null
          fee_minor?: number | null
          id?: string
          kind?: string
          months: number
          paid_at?: string | null
          payer_kingschat?: string | null
          payer_name?: string | null
          period_end?: string | null
          period_start?: string | null
          plan_id: string
          proof_hash?: string | null
          proof_path?: string | null
          provider: string
          provider_ref?: string | null
          reference: string
          refund_reason?: string | null
          refunded_at?: string | null
          refunded_by?: string | null
          renewal_consent_at?: string | null
          renews?: boolean
          renews_from?: string | null
          sandbox?: boolean
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_minor?: number
          checkout_expires_at?: string
          checkout_url?: string | null
          created_at?: string
          currency?: string
          decided_at?: string | null
          decided_by?: string | null
          decline_reason?: string | null
          fee_minor?: number | null
          id?: string
          kind?: string
          months?: number
          paid_at?: string | null
          payer_kingschat?: string | null
          payer_name?: string | null
          period_end?: string | null
          period_start?: string | null
          plan_id?: string
          proof_hash?: string | null
          proof_path?: string | null
          provider?: string
          provider_ref?: string | null
          reference?: string
          refund_reason?: string | null
          refunded_at?: string | null
          refunded_by?: string | null
          renewal_consent_at?: string | null
          renews?: boolean
          renews_from?: string | null
          sandbox?: boolean
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_orders_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "billing_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_plans: {
        Row: {
          id: string
          months: number
          previous_usd_minor: number | null
          price_esp_minor: number
          price_usd_minor: number
          updated_at: string
          usd_changed_at: string | null
          usd_confirmed: boolean
        }
        ComputedFields: never
        Insert: {
          id: string
          months: number
          previous_usd_minor?: number | null
          price_esp_minor: number
          price_usd_minor: number
          updated_at?: string
          usd_changed_at?: string | null
          usd_confirmed?: boolean
        }
        Update: {
          id?: string
          months?: number
          previous_usd_minor?: number | null
          price_esp_minor?: number
          price_usd_minor?: number
          updated_at?: string
          usd_changed_at?: string | null
          usd_confirmed?: boolean
        }
        Relationships: []
      }
      billing_settings: {
        Row: {
          card_enabled: boolean
          espees_enabled: boolean
          espees_username: string | null
          espees_wallet: string | null
          id: boolean
          is_open: boolean
          trial_days: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          card_enabled?: boolean
          espees_enabled?: boolean
          espees_username?: string | null
          espees_wallet?: string | null
          id?: boolean
          is_open?: boolean
          trial_days?: number
          updated_at?: string
        }
        Update: {
          card_enabled?: boolean
          espees_enabled?: boolean
          espees_username?: string | null
          espees_wallet?: string | null
          id?: boolean
          is_open?: boolean
          trial_days?: number
          updated_at?: string
        }
        Relationships: []
      }
      billing_subscriptions: {
        Row: {
          auto_renew: boolean
          created_at: string
          paid_until: string | null
          plan_id: string | null
          reminded_day: string | null
          reminded_week: string | null
          source: string | null
          told_ended: string | null
          told_trial_ended: string | null
          trial_ends_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auto_renew?: boolean
          created_at?: string
          paid_until?: string | null
          plan_id?: string | null
          reminded_day?: string | null
          reminded_week?: string | null
          source?: string | null
          told_ended?: string | null
          told_trial_ended?: string | null
          trial_ends_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          auto_renew?: boolean
          created_at?: string
          paid_until?: string | null
          plan_id?: string | null
          reminded_day?: string | null
          reminded_week?: string | null
          source?: string | null
          told_ended?: string | null
          told_trial_ended?: string | null
          trial_ends_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "billing_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_trial_claims: {
        Row: {
          claimed_at: string
          email_hash: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string
          email_hash: string
        }
        Update: {
          claimed_at?: string
          email_hash?: string
        }
        Relationships: []
      }
      channel_contacts: {
        Row: {
          channel_id: string
          contact_email: string | null
          contact_phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          contact_email?: string | null
          contact_phone?: string | null
          updated_at?: string
        }
        Update: {
          channel_id?: string
          contact_email?: string | null
          contact_phone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "channel_contacts_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: true
            referencedRelation: "cms_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "channel_contacts_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: true
            referencedRelation: "public_channels"
            referencedColumns: ["id"]
          },
        ]
      }
      channel_follows: {
        Row: {
          channel_id: string
          created_at: string
          id: string
          notify: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          created_at?: string
          id?: string
          notify?: boolean
          user_id: string
        }
        Update: {
          channel_id?: string
          created_at?: string
          id?: string
          notify?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "channel_follows_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "cms_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "channel_follows_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "public_channels"
            referencedColumns: ["id"]
          },
        ]
      }
      channel_members: {
        Row: {
          channel_id: string
          created_at: string
          id: string
          invited_email: string | null
          role: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          created_at?: string
          id?: string
          invited_email?: string | null
          role?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          channel_id?: string
          created_at?: string
          id?: string
          invited_email?: string | null
          role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "channel_members_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "cms_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "channel_members_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "public_channels"
            referencedColumns: ["id"]
          },
        ]
      }
      channel_private_streams: {
        Row: {
          channel_id: string
          stream_url: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          stream_url: string
          updated_at?: string
        }
        Update: {
          channel_id?: string
          stream_url?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "channel_private_streams_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: true
            referencedRelation: "cms_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "channel_private_streams_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: true
            referencedRelation: "public_channels"
            referencedColumns: ["id"]
          },
        ]
      }
      channel_services: {
        Row: {
          channel_id: string
          config: NonNullable<Json>
          created_at: string
          display_order: number
          enabled: boolean
          id: string
          service: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          config?: NonNullable<Json>
          created_at?: string
          display_order?: number
          enabled?: boolean
          id?: string
          service: string
          updated_at?: string
        }
        Update: {
          channel_id?: string
          config?: NonNullable<Json>
          created_at?: string
          display_order?: number
          enabled?: boolean
          id?: string
          service?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "channel_services_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "cms_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "channel_services_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "public_channels"
            referencedColumns: ["id"]
          },
        ]
      }
      cms_channels: {
        Row: {
          access: string
          banner_url: string | null
          category: string | null
          contact_email: string | null
          contact_phone: string | null
          country: string | null
          created_at: string
          created_by: string | null
          creator_id: string | null
          deleted_at: string | null
          deleted_by: string | null
          description: string | null
          display_order: number
          fallback_playlist_id: string | null
          featured_content: string[]
          id: string
          is_live: boolean
          is_published: boolean
          is_trending: boolean
          kind: string
          language: string | null
          library_filter_mode: string
          logo_url: string | null
          name: string
          now_playing: Json | null
          playout_enabled: boolean
          podcast_library: string[]
          popularity: number
          region: string | null
          setup_completed_at: string | null
          slug: string
          social_links: NonNullable<Json>
          stream_url: string | null
          tagline: string | null
          tv_source: string
          updated_at: string
          updated_by: string | null
          video_library: string[]
          viewers: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          access?: string
          banner_url?: string | null
          category?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          country?: string | null
          created_at?: string
          created_by?: string | null
          creator_id?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          display_order?: number
          fallback_playlist_id?: string | null
          featured_content?: string[]
          id?: string
          is_live?: boolean
          is_published?: boolean
          is_trending?: boolean
          kind?: string
          language?: string | null
          library_filter_mode?: string
          logo_url?: string | null
          name: string
          now_playing?: Json | null
          playout_enabled?: boolean
          podcast_library?: string[]
          popularity?: number
          region?: string | null
          setup_completed_at?: string | null
          slug: string
          social_links?: NonNullable<Json>
          stream_url?: string | null
          tagline?: string | null
          tv_source?: string
          updated_at?: string
          updated_by?: string | null
          video_library?: string[]
          viewers?: string | null
          website?: string | null
        }
        Update: {
          access?: string
          banner_url?: string | null
          category?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          country?: string | null
          created_at?: string
          created_by?: string | null
          creator_id?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          display_order?: number
          fallback_playlist_id?: string | null
          featured_content?: string[]
          id?: string
          is_live?: boolean
          is_published?: boolean
          is_trending?: boolean
          kind?: string
          language?: string | null
          library_filter_mode?: string
          logo_url?: string | null
          name?: string
          now_playing?: Json | null
          playout_enabled?: boolean
          podcast_library?: string[]
          popularity?: number
          region?: string | null
          setup_completed_at?: string | null
          slug?: string
          social_links?: NonNullable<Json>
          stream_url?: string | null
          tagline?: string | null
          tv_source?: string
          updated_at?: string
          updated_by?: string | null
          video_library?: string[]
          viewers?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cms_channels_fallback_playlist_id_fkey"
            columns: ["fallback_playlist_id"]
            isOneToOne: false
            referencedRelation: "playlists"
            referencedColumns: ["id"]
          },
        ]
      }
      cms_collections: {
        Row: {
          cover_url: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          description: string | null
          id: string
          is_featured: boolean
          is_published: boolean
          name: string
          slug: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          cover_url?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          id?: string
          is_featured?: boolean
          is_published?: boolean
          name: string
          slug: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          cover_url?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          id?: string
          is_featured?: boolean
          is_published?: boolean
          name?: string
          slug?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      cms_events: {
        Row: {
          category: string | null
          channel_id: string | null
          cover_url: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          description: string | null
          ends_at: string | null
          id: string
          is_published: boolean
          is_sponsored: boolean
          name: string
          slug: string
          starts_at: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          channel_id?: string | null
          cover_url?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          ends_at?: string | null
          id?: string
          is_published?: boolean
          is_sponsored?: boolean
          name: string
          slug: string
          starts_at: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          category?: string | null
          channel_id?: string | null
          cover_url?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          ends_at?: string | null
          id?: string
          is_published?: boolean
          is_sponsored?: boolean
          name?: string
          slug?: string
          starts_at?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cms_events_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "cms_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cms_events_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "public_channels"
            referencedColumns: ["id"]
          },
        ]
      }
      cms_schedule: {
        Row: {
          category: string | null
          channel_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          description: string | null
          ends_at: string
          id: string
          is_published: boolean
          program_title: string
          starts_at: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          channel_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          ends_at: string
          id?: string
          is_published?: boolean
          program_title: string
          starts_at: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          category?: string | null
          channel_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          ends_at?: string
          id?: string
          is_published?: boolean
          program_title?: string
          starts_at?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cms_schedule_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "cms_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cms_schedule_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "public_channels"
            referencedColumns: ["id"]
          },
        ]
      }
      cms_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      cms_sponsors: {
        Row: {
          channel_ids: string[]
          created_at: string
          created_by: string | null
          cta_label: string | null
          cta_url: string | null
          deleted_at: string | null
          deleted_by: string | null
          description: string | null
          ends_at: string | null
          event_ids: string[]
          headline: string | null
          home_sections: string[]
          id: string
          image_url: string | null
          is_active: boolean
          name: string
          placement: string
          placements: string[]
          priority: number
          starts_at: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          channel_ids?: string[]
          created_at?: string
          created_by?: string | null
          cta_label?: string | null
          cta_url?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          ends_at?: string | null
          event_ids?: string[]
          headline?: string | null
          home_sections?: string[]
          id?: string
          image_url?: string | null
          is_active?: boolean
          name: string
          placement?: string
          placements?: string[]
          priority?: number
          starts_at?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          channel_ids?: string[]
          created_at?: string
          created_by?: string | null
          cta_label?: string | null
          cta_url?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          ends_at?: string | null
          event_ids?: string[]
          headline?: string | null
          home_sections?: string[]
          id?: string
          image_url?: string | null
          is_active?: boolean
          name?: string
          placement?: string
          placements?: string[]
          priority?: number
          starts_at?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      cms_titles: {
        Row: {
          access: string
          backdrop_url: string | null
          cast_list: string[]
          channel_id: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          display_order: number
          duration_label: string | null
          duration_minutes: number | null
          episodes: number | null
          fresh_override: string
          genre: string | null
          id: string
          is_featured: boolean
          is_published: boolean
          kind: string
          poster_url: string | null
          rating: string | null
          seasons: number | null
          slug: string
          stream_url: string | null
          synopsis: string | null
          title: string
          trailer_url: string | null
          updated_at: string
          updated_by: string | null
          year: number | null
        }
        ComputedFields: never
        Insert: {
          access?: string
          backdrop_url?: string | null
          cast_list?: string[]
          channel_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          display_order?: number
          duration_label?: string | null
          duration_minutes?: number | null
          episodes?: number | null
          fresh_override?: string
          genre?: string | null
          id?: string
          is_featured?: boolean
          is_published?: boolean
          kind?: string
          poster_url?: string | null
          rating?: string | null
          seasons?: number | null
          slug: string
          stream_url?: string | null
          synopsis?: string | null
          title: string
          trailer_url?: string | null
          updated_at?: string
          updated_by?: string | null
          year?: number | null
        }
        Update: {
          access?: string
          backdrop_url?: string | null
          cast_list?: string[]
          channel_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          display_order?: number
          duration_label?: string | null
          duration_minutes?: number | null
          episodes?: number | null
          fresh_override?: string
          genre?: string | null
          id?: string
          is_featured?: boolean
          is_published?: boolean
          kind?: string
          poster_url?: string | null
          rating?: string | null
          seasons?: number | null
          slug?: string
          stream_url?: string | null
          synopsis?: string | null
          title?: string
          trailer_url?: string | null
          updated_at?: string
          updated_by?: string | null
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "cms_titles_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "cms_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cms_titles_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "public_channels"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_applications: {
        Row: {
          category: string | null
          channel_name: string | null
          created_at: string
          description: string | null
          id: string
          onboarded_at: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          channel_name?: string | null
          created_at?: string
          description?: string | null
          id?: string
          onboarded_at?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string | null
          channel_name?: string | null
          created_at?: string
          description?: string | null
          id?: string
          onboarded_at?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      device_push_tokens: {
        Row: {
          created_at: string
          id: string
          platform: string
          token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          platform?: string
          token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          platform?: string
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      enterprise_leads: {
        Row: {
          created_at: string
          email: string
          id: string
          message: string | null
          name: string
          org: string | null
          plan: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          message?: string | null
          name: string
          org?: string | null
          plan?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          message?: string | null
          name?: string
          org?: string | null
          plan?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      hero_requests: {
        Row: {
          admin_note: string | null
          channel_id: string
          content_kind: string
          content_slug: string | null
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          ppv_event_id: string | null
          programme_id: string | null
          requested_by: string
          reviewed_at: string | null
          reviewed_by: string | null
          starts_at: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          channel_id: string
          content_kind: string
          content_slug?: string | null
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          ppv_event_id?: string | null
          programme_id?: string | null
          requested_by: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          starts_at?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          admin_note?: string | null
          channel_id?: string
          content_kind?: string
          content_slug?: string | null
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          ppv_event_id?: string | null
          programme_id?: string | null
          requested_by?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          starts_at?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hero_requests_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "cms_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hero_requests_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "public_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hero_requests_ppv_event_id_fkey"
            columns: ["ppv_event_id"]
            isOneToOne: false
            referencedRelation: "ppv_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hero_requests_programme_id_fkey"
            columns: ["programme_id"]
            isOneToOne: false
            referencedRelation: "cms_schedule"
            referencedColumns: ["id"]
          },
        ]
      }
      kingschat_identities: {
        Row: {
          access_token: string | null
          avatar_url: string | null
          created_at: string
          expires_at: string | null
          id: string
          kingschat_user_id: string
          name: string | null
          refresh_token: string | null
          updated_at: string
          user_id: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          access_token?: string | null
          avatar_url?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          kingschat_user_id: string
          name?: string | null
          refresh_token?: string | null
          updated_at?: string
          user_id: string
          username?: string | null
        }
        Update: {
          access_token?: string | null
          avatar_url?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          kingschat_user_id?: string
          name?: string | null
          refresh_token?: string | null
          updated_at?: string
          user_id?: string
          username?: string | null
        }
        Relationships: []
      }
      kingschat_login_attempts: {
        Row: {
          created_at: string
          device: string | null
          error: string | null
          id: string
          poll_secret: string
          return_path: string
          session: Json | null
          short_code: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device?: string | null
          error?: string | null
          id?: string
          poll_secret: string
          return_path?: string
          session?: Json | null
          short_code?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          device?: string | null
          error?: string | null
          id?: string
          poll_secret?: string
          return_path?: string
          session?: Json | null
          short_code?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      live_inputs: {
        Row: {
          channel_id: string
          created_at: string
          id: string
          last_connected_at: string | null
          meta: NonNullable<Json>
          playback_dash_url: string | null
          playback_hls_url: string | null
          provider: string
          provider_input_id: string | null
          recording_enabled: boolean
          rtmps_stream_key: string | null
          rtmps_url: string | null
          service: string
          srt_url: string | null
          status: string
          updated_at: string
          webrtc_url: string | null
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          created_at?: string
          id?: string
          last_connected_at?: string | null
          meta?: NonNullable<Json>
          playback_dash_url?: string | null
          playback_hls_url?: string | null
          provider?: string
          provider_input_id?: string | null
          recording_enabled?: boolean
          rtmps_stream_key?: string | null
          rtmps_url?: string | null
          service?: string
          srt_url?: string | null
          status?: string
          updated_at?: string
          webrtc_url?: string | null
        }
        Update: {
          channel_id?: string
          created_at?: string
          id?: string
          last_connected_at?: string | null
          meta?: NonNullable<Json>
          playback_dash_url?: string | null
          playback_hls_url?: string | null
          provider?: string
          provider_input_id?: string | null
          recording_enabled?: boolean
          rtmps_stream_key?: string | null
          rtmps_url?: string | null
          service?: string
          srt_url?: string | null
          status?: string
          updated_at?: string
          webrtc_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "live_inputs_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "cms_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_inputs_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "public_channels"
            referencedColumns: ["id"]
          },
        ]
      }
      live_sessions: {
        Row: {
          channel_id: string
          created_at: string
          description: string | null
          ended_at: string | null
          id: string
          live_input_id: string | null
          peak_viewers: number
          playback_hls_url: string | null
          poster_url: string | null
          recording_url: string | null
          scheduled_start: string | null
          started_at: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          created_at?: string
          description?: string | null
          ended_at?: string | null
          id?: string
          live_input_id?: string | null
          peak_viewers?: number
          playback_hls_url?: string | null
          poster_url?: string | null
          recording_url?: string | null
          scheduled_start?: string | null
          started_at?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Update: {
          channel_id?: string
          created_at?: string
          description?: string | null
          ended_at?: string | null
          id?: string
          live_input_id?: string | null
          peak_viewers?: number
          playback_hls_url?: string | null
          poster_url?: string | null
          recording_url?: string | null
          scheduled_start?: string | null
          started_at?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_sessions_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "cms_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_sessions_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "public_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_sessions_live_input_id_fkey"
            columns: ["live_input_id"]
            isOneToOne: false
            referencedRelation: "live_inputs"
            referencedColumns: ["id"]
          },
        ]
      }
      login_history: {
        Row: {
          created_at: string
          event: string
          id: string
          ip_address: string | null
          provider: string | null
          success: boolean
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event: string
          id?: string
          ip_address?: string | null
          provider?: string | null
          success?: boolean
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          event?: string
          id?: string
          ip_address?: string | null
          provider?: string | null
          success?: boolean
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      media_assets: {
        Row: {
          channel_id: string
          created_at: string
          created_by: string | null
          description: string | null
          duration_seconds: number
          id: string
          media_type: string
          meta: NonNullable<Json>
          poster_url: string | null
          source_url: string | null
          status: string
          title: string
          title_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          duration_seconds?: number
          id?: string
          media_type?: string
          meta?: NonNullable<Json>
          poster_url?: string | null
          source_url?: string | null
          status?: string
          title: string
          title_id?: string | null
          updated_at?: string
        }
        Update: {
          channel_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          duration_seconds?: number
          id?: string
          media_type?: string
          meta?: NonNullable<Json>
          poster_url?: string | null
          source_url?: string | null
          status?: string
          title?: string
          title_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "media_assets_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "cms_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_assets_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "public_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_assets_title_id_fkey"
            columns: ["title_id"]
            isOneToOne: false
            referencedRelation: "cms_titles"
            referencedColumns: ["id"]
          },
        ]
      }
      music_album_artists: {
        Row: {
          album_id: string
          artist_id: string
          position: number
          role: string
        }
        ComputedFields: never
        Insert: {
          album_id: string
          artist_id: string
          position?: number
          role?: string
        }
        Update: {
          album_id?: string
          artist_id?: string
          position?: number
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "music_album_artists_album_id_fkey"
            columns: ["album_id"]
            isOneToOne: false
            referencedRelation: "music_albums"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "music_album_artists_artist_id_fkey"
            columns: ["artist_id"]
            isOneToOne: false
            referencedRelation: "music_artists"
            referencedColumns: ["id"]
          },
        ]
      }
      music_albums: {
        Row: {
          album_type: string
          copyright_line: string | null
          cover_url: string | null
          created_at: string
          deleted_at: string | null
          description: string | null
          id: string
          is_featured: boolean
          primary_artist_id: string
          rejection_reason: string | null
          release_date: string | null
          slug: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          album_type?: string
          copyright_line?: string | null
          cover_url?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_featured?: boolean
          primary_artist_id: string
          rejection_reason?: string | null
          release_date?: string | null
          slug: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          album_type?: string
          copyright_line?: string | null
          cover_url?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_featured?: boolean
          primary_artist_id?: string
          rejection_reason?: string | null
          release_date?: string | null
          slug?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "music_albums_primary_artist_id_fkey"
            columns: ["primary_artist_id"]
            isOneToOne: false
            referencedRelation: "music_artists"
            referencedColumns: ["id"]
          },
        ]
      }
      music_artist_applications: {
        Row: {
          artist_name: string
          created_at: string
          id: string
          identity_path: string | null
          message: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          social_links: NonNullable<Json>
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          artist_name: string
          created_at?: string
          id?: string
          identity_path?: string | null
          message?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          social_links?: NonNullable<Json>
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          artist_name?: string
          created_at?: string
          id?: string
          identity_path?: string | null
          message?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          social_links?: NonNullable<Json>
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      music_artist_members: {
        Row: {
          artist_id: string
          created_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          artist_id: string
          created_at?: string
          role: string
          user_id: string
        }
        Update: {
          artist_id?: string
          created_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "music_artist_members_artist_id_fkey"
            columns: ["artist_id"]
            isOneToOne: false
            referencedRelation: "music_artists"
            referencedColumns: ["id"]
          },
        ]
      }
      music_artists: {
        Row: {
          banner_url: string | null
          biography: string | null
          created_at: string
          deleted_at: string | null
          id: string
          is_featured: boolean
          is_published: boolean
          name: string
          photo_url: string | null
          pinned_track_id: string | null
          slug: string
          social_links: NonNullable<Json>
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          banner_url?: string | null
          biography?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_featured?: boolean
          is_published?: boolean
          name: string
          photo_url?: string | null
          pinned_track_id?: string | null
          slug: string
          social_links?: NonNullable<Json>
          sort_order?: number
          updated_at?: string
        }
        Update: {
          banner_url?: string | null
          biography?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_featured?: boolean
          is_published?: boolean
          name?: string
          photo_url?: string | null
          pinned_track_id?: string | null
          slug?: string
          social_links?: NonNullable<Json>
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "music_artists_pinned_track_fk"
            columns: ["pinned_track_id"]
            isOneToOne: false
            referencedRelation: "music_tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      music_feature_requests: {
        Row: {
          album_id: string | null
          artist_id: string
          created_at: string
          id: string
          message: string | null
          rejection_reason: string | null
          requested_by: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          track_id: string | null
        }
        ComputedFields: never
        Insert: {
          album_id?: string | null
          artist_id: string
          created_at?: string
          id?: string
          message?: string | null
          rejection_reason?: string | null
          requested_by?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          track_id?: string | null
        }
        Update: {
          album_id?: string | null
          artist_id?: string
          created_at?: string
          id?: string
          message?: string | null
          rejection_reason?: string | null
          requested_by?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          track_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "music_feature_requests_album_id_fkey"
            columns: ["album_id"]
            isOneToOne: false
            referencedRelation: "music_albums"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "music_feature_requests_artist_id_fkey"
            columns: ["artist_id"]
            isOneToOne: false
            referencedRelation: "music_artists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "music_feature_requests_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "music_tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      music_follows: {
        Row: {
          artist_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          artist_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          artist_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "music_follows_artist_id_fkey"
            columns: ["artist_id"]
            isOneToOne: false
            referencedRelation: "music_artists"
            referencedColumns: ["id"]
          },
        ]
      }
      music_library: {
        Row: {
          album_id: string | null
          created_at: string
          id: string
          playlist_id: string | null
          track_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          album_id?: string | null
          created_at?: string
          id?: string
          playlist_id?: string | null
          track_id?: string | null
          user_id: string
        }
        Update: {
          album_id?: string | null
          created_at?: string
          id?: string
          playlist_id?: string | null
          track_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "music_library_album_id_fkey"
            columns: ["album_id"]
            isOneToOne: false
            referencedRelation: "music_albums"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "music_library_playlist_id_fkey"
            columns: ["playlist_id"]
            isOneToOne: false
            referencedRelation: "music_playlists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "music_library_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "music_tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      music_lyrics: {
        Row: {
          plain_text: string | null
          rejection_reason: string | null
          status: string
          synced_lines: Json | null
          track_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          plain_text?: string | null
          rejection_reason?: string | null
          status?: string
          synced_lines?: Json | null
          track_id: string
          updated_at?: string
        }
        Update: {
          plain_text?: string | null
          rejection_reason?: string | null
          status?: string
          synced_lines?: Json | null
          track_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "music_lyrics_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: true
            referencedRelation: "music_tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      music_play_sessions: {
        Row: {
          country: string | null
          id: string
          paid_plan: boolean
          source: string
          started_at: string
          track_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          country?: string | null
          id?: string
          paid_plan?: boolean
          source: string
          started_at?: string
          track_id: string
          user_id: string
        }
        Update: {
          country?: string | null
          id?: string
          paid_plan?: boolean
          source?: string
          started_at?: string
          track_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "music_play_sessions_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "music_tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      music_playlist_revisions: {
        Row: {
          created_at: string
          id: string
          playlist_id: string
          proposed: NonNullable<Json>
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          submitted_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          playlist_id: string
          proposed: NonNullable<Json>
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_by: string
        }
        Update: {
          created_at?: string
          id?: string
          playlist_id?: string
          proposed?: NonNullable<Json>
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "music_playlist_revisions_playlist_id_fkey"
            columns: ["playlist_id"]
            isOneToOne: false
            referencedRelation: "music_playlists"
            referencedColumns: ["id"]
          },
        ]
      }
      music_playlist_tracks: {
        Row: {
          created_at: string
          playlist_id: string
          position: number
          track_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          playlist_id: string
          position?: number
          track_id: string
        }
        Update: {
          created_at?: string
          playlist_id?: string
          position?: number
          track_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "music_playlist_tracks_playlist_id_fkey"
            columns: ["playlist_id"]
            isOneToOne: false
            referencedRelation: "music_playlists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "music_playlist_tracks_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "music_tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      music_playlists: {
        Row: {
          cover_url: string | null
          created_at: string
          deleted_at: string | null
          description: string | null
          id: string
          is_published: boolean
          owner_user_id: string | null
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cover_url?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_published?: boolean
          owner_user_id?: string | null
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          cover_url?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_published?: boolean
          owner_user_id?: string | null
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      music_plays: {
        Row: {
          country: string | null
          created_at: string
          id: string
          paid_plan: boolean
          seconds: number
          source: string
          track_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          country?: string | null
          created_at?: string
          id?: string
          paid_plan?: boolean
          seconds: number
          source: string
          track_id: string
          user_id?: string | null
        }
        Update: {
          country?: string | null
          created_at?: string
          id?: string
          paid_plan?: boolean
          seconds?: number
          source?: string
          track_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "music_plays_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "music_tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      music_revisions: {
        Row: {
          artist_id: string
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          proposed: NonNullable<Json>
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          submitted_by: string | null
        }
        ComputedFields: never
        Insert: {
          artist_id: string
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          proposed?: NonNullable<Json>
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_by?: string | null
        }
        Update: {
          artist_id?: string
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          proposed?: NonNullable<Json>
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "music_revisions_artist_id_fkey"
            columns: ["artist_id"]
            isOneToOne: false
            referencedRelation: "music_artists"
            referencedColumns: ["id"]
          },
        ]
      }
      music_royalty_statements: {
        Row: {
          amount_minor: number
          artist_id: string
          created_at: string
          currency: string
          id: string
          paid_at: string | null
          period_end: string
          period_start: string
          plays: number
          status: string
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          artist_id: string
          created_at?: string
          currency: string
          id?: string
          paid_at?: string | null
          period_end: string
          period_start: string
          plays: number
          status?: string
        }
        Update: {
          amount_minor?: number
          artist_id?: string
          created_at?: string
          currency?: string
          id?: string
          paid_at?: string | null
          period_end?: string
          period_start?: string
          plays?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "music_royalty_statements_artist_id_fkey"
            columns: ["artist_id"]
            isOneToOne: false
            referencedRelation: "music_artists"
            referencedColumns: ["id"]
          },
        ]
      }
      music_team_invites: {
        Row: {
          artist_id: string
          created_at: string
          declined_at: string | null
          email: string
          id: string
          invited_by: string | null
          role: string
        }
        ComputedFields: never
        Insert: {
          artist_id: string
          created_at?: string
          declined_at?: string | null
          email: string
          id?: string
          invited_by?: string | null
          role: string
        }
        Update: {
          artist_id?: string
          created_at?: string
          declined_at?: string | null
          email?: string
          id?: string
          invited_by?: string | null
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "music_team_invites_artist_id_fkey"
            columns: ["artist_id"]
            isOneToOne: false
            referencedRelation: "music_artists"
            referencedColumns: ["id"]
          },
        ]
      }
      music_track_artists: {
        Row: {
          artist_id: string
          position: number
          role: string
          track_id: string
        }
        ComputedFields: never
        Insert: {
          artist_id: string
          position?: number
          role?: string
          track_id: string
        }
        Update: {
          artist_id?: string
          position?: number
          role?: string
          track_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "music_track_artists_artist_id_fkey"
            columns: ["artist_id"]
            isOneToOne: false
            referencedRelation: "music_artists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "music_track_artists_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "music_tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      music_track_files: {
        Row: {
          audio_path: string | null
          preview_path: string | null
          rights_confirmed_by: string | null
          track_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audio_path?: string | null
          preview_path?: string | null
          rights_confirmed_by?: string | null
          track_id: string
          updated_at?: string
        }
        Update: {
          audio_path?: string | null
          preview_path?: string | null
          rights_confirmed_by?: string | null
          track_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "music_track_files_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: true
            referencedRelation: "music_tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      music_tracks: {
        Row: {
          access: string
          access_confirmed_at: string | null
          album_id: string | null
          audio_ready: boolean
          blocked_countries: string[]
          copyright_line: string | null
          cover_url: string | null
          created_at: string
          credits: string | null
          deleted_at: string | null
          disc_number: number
          duration_seconds: number
          free_download: boolean
          genre: string | null
          id: string
          is_featured: boolean
          kids_safe: boolean
          language: string | null
          preview_ready: boolean
          primary_artist_id: string
          rejection_reason: string | null
          release_date: string | null
          rights_confirmed_at: string | null
          slug: string
          status: string
          suggested_free: boolean
          title: string
          track_number: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access?: string
          access_confirmed_at?: string | null
          album_id?: string | null
          audio_ready?: boolean
          blocked_countries?: string[]
          copyright_line?: string | null
          cover_url?: string | null
          created_at?: string
          credits?: string | null
          deleted_at?: string | null
          disc_number?: number
          duration_seconds?: number
          free_download?: boolean
          genre?: string | null
          id?: string
          is_featured?: boolean
          kids_safe?: boolean
          language?: string | null
          preview_ready?: boolean
          primary_artist_id: string
          rejection_reason?: string | null
          release_date?: string | null
          rights_confirmed_at?: string | null
          slug: string
          status?: string
          suggested_free?: boolean
          title: string
          track_number?: number | null
          updated_at?: string
        }
        Update: {
          access?: string
          access_confirmed_at?: string | null
          album_id?: string | null
          audio_ready?: boolean
          blocked_countries?: string[]
          copyright_line?: string | null
          cover_url?: string | null
          created_at?: string
          credits?: string | null
          deleted_at?: string | null
          disc_number?: number
          duration_seconds?: number
          free_download?: boolean
          genre?: string | null
          id?: string
          is_featured?: boolean
          kids_safe?: boolean
          language?: string | null
          preview_ready?: boolean
          primary_artist_id?: string
          rejection_reason?: string | null
          release_date?: string | null
          rights_confirmed_at?: string | null
          slug?: string
          status?: string
          suggested_free?: boolean
          title?: string
          track_number?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "music_tracks_album_id_fkey"
            columns: ["album_id"]
            isOneToOne: false
            referencedRelation: "music_albums"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "music_tracks_primary_artist_id_fkey"
            columns: ["primary_artist_id"]
            isOneToOne: false
            referencedRelation: "music_artists"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_campaigns: {
        Row: {
          body: string
          created_at: string
          created_by: string
          error: string | null
          id: string
          image_url: string | null
          link: string | null
          place: string
          push_count: number
          recipient_count: number
          segment: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          created_by: string
          error?: string | null
          id?: string
          image_url?: string | null
          link?: string | null
          place?: string
          push_count?: number
          recipient_count?: number
          segment?: string
          status?: string
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string
          error?: string | null
          id?: string
          image_url?: string | null
          link?: string | null
          place?: string
          push_count?: number
          recipient_count?: number
          segment?: string
          status?: string
          title?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          image_url: string | null
          kind: string
          link: string | null
          place: string
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          kind?: string
          link?: string | null
          place?: string
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          kind?: string
          link?: string | null
          place?: string
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      playback_events: {
        Row: {
          channel_id: string | null
          created_at: string
          event: string
          id: string
          platform: string | null
          seconds: number
          service: string
          session_id: string | null
          title_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          channel_id?: string | null
          created_at?: string
          event?: string
          id?: string
          platform?: string | null
          seconds?: number
          service?: string
          session_id?: string | null
          title_id?: string | null
          user_id?: string | null
        }
        Update: {
          channel_id?: string | null
          created_at?: string
          event?: string
          id?: string
          platform?: string | null
          seconds?: number
          service?: string
          session_id?: string | null
          title_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "playback_events_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "cms_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "playback_events_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "public_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "playback_events_title_id_fkey"
            columns: ["title_id"]
            isOneToOne: false
            referencedRelation: "cms_titles"
            referencedColumns: ["id"]
          },
        ]
      }
      playlist_items: {
        Row: {
          created_at: string
          id: string
          media_asset_id: string
          playlist_id: string
          position: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          media_asset_id: string
          playlist_id: string
          position?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          media_asset_id?: string
          playlist_id?: string
          position?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "playlist_items_media_asset_id_fkey"
            columns: ["media_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "playlist_items_playlist_id_fkey"
            columns: ["playlist_id"]
            isOneToOne: false
            referencedRelation: "playlists"
            referencedColumns: ["id"]
          },
        ]
      }
      playlists: {
        Row: {
          channel_id: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          loop_enabled: boolean
          name: string
          service: string
          shuffle: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          loop_enabled?: boolean
          name: string
          service?: string
          shuffle?: boolean
          updated_at?: string
        }
        Update: {
          channel_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          loop_enabled?: boolean
          name?: string
          service?: string
          shuffle?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "playlists_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "cms_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "playlists_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "public_channels"
            referencedColumns: ["id"]
          },
        ]
      }
      playout_schedules: {
        Row: {
          channel_id: string
          created_at: string
          created_by: string | null
          days_of_week: number[]
          duration_minutes: number
          id: string
          is_active: boolean
          name: string
          playlist_id: string | null
          priority: number
          recurrence: string
          service: string
          starts_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          created_at?: string
          created_by?: string | null
          days_of_week?: number[]
          duration_minutes?: number
          id?: string
          is_active?: boolean
          name: string
          playlist_id?: string | null
          priority?: number
          recurrence?: string
          service?: string
          starts_at: string
          updated_at?: string
        }
        Update: {
          channel_id?: string
          created_at?: string
          created_by?: string | null
          days_of_week?: number[]
          duration_minutes?: number
          id?: string
          is_active?: boolean
          name?: string
          playlist_id?: string | null
          priority?: number
          recurrence?: string
          service?: string
          starts_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "playout_schedules_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "cms_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "playout_schedules_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "public_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "playout_schedules_playlist_id_fkey"
            columns: ["playlist_id"]
            isOneToOne: false
            referencedRelation: "playlists"
            referencedColumns: ["id"]
          },
        ]
      }
      ppv_channel_settings: {
        Row: {
          approval_required: boolean
          channel_id: string
          enabled: boolean
          platform_commission_bps: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approval_required?: boolean
          channel_id: string
          enabled?: boolean
          platform_commission_bps?: number | null
          updated_at?: string
        }
        Update: {
          approval_required?: boolean
          channel_id?: string
          enabled?: boolean
          platform_commission_bps?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ppv_channel_settings_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: true
            referencedRelation: "cms_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ppv_channel_settings_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: true
            referencedRelation: "public_channels"
            referencedColumns: ["id"]
          },
        ]
      }
      ppv_events: {
        Row: {
          admin_note: string
          channel_id: string
          created_at: string
          created_by: string
          description: string
          duration_minutes: number
          event_type: string
          id: string
          platform_commission_bps: number | null
          poster_url: string | null
          price_ngn_minor: number
          price_usd_minor: number
          rental_start_days: number
          replay_hours: number
          sales_starts_at: string
          starts_at: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string
          channel_id: string
          created_at?: string
          created_by?: string
          description?: string
          duration_minutes?: number
          event_type?: string
          id?: string
          platform_commission_bps?: number | null
          poster_url?: string | null
          price_ngn_minor: number
          price_usd_minor: number
          rental_start_days?: number
          replay_hours?: number
          sales_starts_at?: string
          starts_at: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          admin_note?: string
          channel_id?: string
          created_at?: string
          created_by?: string
          description?: string
          duration_minutes?: number
          event_type?: string
          id?: string
          platform_commission_bps?: number | null
          poster_url?: string | null
          price_ngn_minor?: number
          price_usd_minor?: number
          rental_start_days?: number
          replay_hours?: number
          sales_starts_at?: string
          starts_at?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ppv_events_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "cms_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ppv_events_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "public_channels"
            referencedColumns: ["id"]
          },
        ]
      }
      ppv_ledger_entries: {
        Row: {
          account: string
          amount_minor: number
          created_at: string
          currency: string
          kind: string
          order_id: string
        }
        ComputedFields: never
        Insert: {
          account: string
          amount_minor: number
          created_at?: string
          currency?: string
          kind: string
          order_id: string
        }
        Update: {
          account?: string
          amount_minor?: number
          created_at?: string
          currency?: string
          kind?: string
          order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ppv_ledger_entries_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "ppv_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      ppv_orders: {
        Row: {
          access_expires_at: string
          access_starts_at: string
          amount_minor: number
          checkout_claimed_at: string | null
          checkout_expires_at: string
          checkout_url: string | null
          commission_bps: number
          created_at: string
          currency: string
          event_id: string
          id: string
          payment_state: string
          provider: string
          reference: string
          refunded_at: string | null
          sandbox: boolean
          status: string
          user_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          access_expires_at: string
          access_starts_at: string
          amount_minor: number
          checkout_claimed_at?: string | null
          checkout_expires_at?: string
          checkout_url?: string | null
          commission_bps?: number
          created_at?: string
          currency?: string
          event_id: string
          id?: string
          payment_state?: string
          provider?: string
          reference: string
          refunded_at?: string | null
          sandbox: boolean
          status?: string
          user_id: string
          verified_at?: string | null
        }
        Update: {
          access_expires_at?: string
          access_starts_at?: string
          amount_minor?: number
          checkout_claimed_at?: string | null
          checkout_expires_at?: string
          checkout_url?: string | null
          commission_bps?: number
          created_at?: string
          currency?: string
          event_id?: string
          id?: string
          payment_state?: string
          provider?: string
          reference?: string
          refunded_at?: string | null
          sandbox?: boolean
          status?: string
          user_id?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ppv_orders_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "ppv_events"
            referencedColumns: ["id"]
          },
        ]
      }
      ppv_payment_audit: {
        Row: {
          action: string
          created_at: string
          id: string
          order_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: string
          order_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          order_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ppv_payment_audit_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "ppv_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      ppv_platform_settings: {
        Row: {
          enabled: boolean
          id: boolean
          platform_commission_bps: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          id?: boolean
          platform_commission_bps?: number
          updated_at?: string
        }
        Update: {
          enabled?: boolean
          id?: boolean
          platform_commission_bps?: number
          updated_at?: string
        }
        Relationships: []
      }
      ppv_playback_assets: {
        Row: {
          allowed_countries: string[]
          event_id: string
          sales_enabled: boolean
          sandbox: boolean
          stream_uid: string
        }
        ComputedFields: never
        Insert: {
          allowed_countries?: string[]
          event_id: string
          sales_enabled?: boolean
          sandbox?: boolean
          stream_uid: string
        }
        Update: {
          allowed_countries?: string[]
          event_id?: string
          sales_enabled?: boolean
          sandbox?: boolean
          stream_uid?: string
        }
        Relationships: [
          {
            foreignKeyName: "ppv_playback_assets_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "ppv_events"
            referencedColumns: ["id"]
          },
        ]
      }
      ppv_playback_sessions: {
        Row: {
          ended_at: string | null
          heartbeat_at: string
          id: string
          order_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ended_at?: string | null
          heartbeat_at?: string
          id: string
          order_id: string
          user_id: string
        }
        Update: {
          ended_at?: string | null
          heartbeat_at?: string
          id?: string
          order_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ppv_playback_sessions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "ppv_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      ppv_receipts: {
        Row: {
          amount_minor: number
          channel_minor: number
          order_id: string
          platform_minor: number
          verified_at: string
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          channel_minor: number
          order_id: string
          platform_minor: number
          verified_at?: string
        }
        Update: {
          amount_minor?: number
          channel_minor?: number
          order_id?: string
          platform_minor?: number
          verified_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ppv_receipts_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "ppv_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      ppv_request_limits: {
        Row: {
          action: string
          attempts: number
          user_id: string
          window_at: string
        }
        ComputedFields: never
        Insert: {
          action: string
          attempts?: number
          user_id: string
          window_at?: string
        }
        Update: {
          action?: string
          attempts?: number
          user_id?: string
          window_at?: string
        }
        Relationships: []
      }
      ppv_webhook_events: {
        Row: {
          event: string
          payload_sha256: string
          processed_at: string | null
          received_at: string
          reference: string
        }
        ComputedFields: never
        Insert: {
          event: string
          payload_sha256: string
          processed_at?: string | null
          received_at?: string
          reference: string
        }
        Update: {
          event?: string
          payload_sha256?: string
          processed_at?: string | null
          received_at?: string
          reference?: string
        }
        Relationships: []
      }
      private_addresses: {
        Row: {
          item_id: string
          kind: string
          stream_url: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          item_id: string
          kind: string
          stream_url: string
          updated_at?: string
        }
        Update: {
          item_id?: string
          kind?: string
          stream_url?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          handle: string | null
          id: string
          last_sign_in_at: string | null
          mfa_enrolled: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          handle?: string | null
          id: string
          last_sign_in_at?: string | null
          mfa_enrolled?: boolean
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          handle?: string | null
          id?: string
          last_sign_in_at?: string | null
          mfa_enrolled?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      radio_settings: {
        Row: {
          access: string
          artwork_url: string | null
          bitrate_kbps: number
          channel_id: string
          created_at: string
          format: string
          id: string
          is_enabled: boolean
          metadata_provider: string
          metadata_url: string | null
          now_playing_artist: string | null
          now_playing_artwork_url: string | null
          now_playing_title: string | null
          now_playing_updated_at: string | null
          station_message: string | null
          stream_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access?: string
          artwork_url?: string | null
          bitrate_kbps?: number
          channel_id: string
          created_at?: string
          format?: string
          id?: string
          is_enabled?: boolean
          metadata_provider?: string
          metadata_url?: string | null
          now_playing_artist?: string | null
          now_playing_artwork_url?: string | null
          now_playing_title?: string | null
          now_playing_updated_at?: string | null
          station_message?: string | null
          stream_url?: string | null
          updated_at?: string
        }
        Update: {
          access?: string
          artwork_url?: string | null
          bitrate_kbps?: number
          channel_id?: string
          created_at?: string
          format?: string
          id?: string
          is_enabled?: boolean
          metadata_provider?: string
          metadata_url?: string | null
          now_playing_artist?: string | null
          now_playing_artwork_url?: string | null
          now_playing_title?: string | null
          now_playing_updated_at?: string | null
          station_message?: string | null
          stream_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "radio_settings_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: true
            referencedRelation: "cms_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "radio_settings_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: true
            referencedRelation: "public_channels"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      public_channels: {
        Row: {
          access: string | null
          banner_url: string | null
          category: string | null
          country: string | null
          created_at: string | null
          creator_id: string | null
          deleted_at: string | null
          description: string | null
          display_order: number | null
          fallback_playlist_id: string | null
          featured_content: string[] | null
          id: string | null
          is_live: boolean | null
          is_published: boolean | null
          is_trending: boolean | null
          kind: string | null
          language: string | null
          library_filter_mode: string | null
          logo_url: string | null
          name: string | null
          now_playing: Json | null
          playout_enabled: boolean | null
          podcast_library: string[] | null
          popularity: number | null
          region: string | null
          slug: string | null
          social_links: Json | null
          stream_url: string | null
          tagline: string | null
          tv_source: string | null
          updated_at: string | null
          video_library: string[] | null
          viewers: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          access?: string | null
          banner_url?: string | null
          category?: string | null
          country?: string | null
          created_at?: string | null
          creator_id?: string | null
          deleted_at?: string | null
          description?: string | null
          display_order?: number | null
          fallback_playlist_id?: string | null
          featured_content?: string[] | null
          id?: string | null
          is_live?: boolean | null
          is_published?: boolean | null
          is_trending?: boolean | null
          kind?: string | null
          language?: string | null
          library_filter_mode?: string | null
          logo_url?: string | null
          name?: string | null
          now_playing?: Json | null
          playout_enabled?: boolean | null
          podcast_library?: string[] | null
          popularity?: number | null
          region?: string | null
          slug?: string | null
          social_links?: Json | null
          stream_url?: string | null
          tagline?: string | null
          tv_source?: string | null
          updated_at?: string | null
          video_library?: string[] | null
          viewers?: string | null
          website?: string | null
        }
        Update: {
          access?: string | null
          banner_url?: string | null
          category?: string | null
          country?: string | null
          created_at?: string | null
          creator_id?: string | null
          deleted_at?: string | null
          description?: string | null
          display_order?: number | null
          fallback_playlist_id?: string | null
          featured_content?: string[] | null
          id?: string | null
          is_live?: boolean | null
          is_published?: boolean | null
          is_trending?: boolean | null
          kind?: string | null
          language?: string | null
          library_filter_mode?: string | null
          logo_url?: string | null
          name?: string | null
          now_playing?: Json | null
          playout_enabled?: boolean | null
          podcast_library?: string[] | null
          popularity?: number | null
          region?: string | null
          slug?: string | null
          social_links?: Json | null
          stream_url?: string | null
          tagline?: string | null
          tv_source?: string | null
          updated_at?: string | null
          video_library?: string[] | null
          viewers?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cms_channels_fallback_playlist_id_fkey"
            columns: ["fallback_playlist_id"]
            isOneToOne: false
            referencedRelation: "playlists"
            referencedColumns: ["id"]
          },
        ]
      }
      public_profiles: {
        Row: {
          avatar_url: string | null
          display_name: string | null
          handle: string | null
          id: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          display_name?: string | null
          handle?: string | null
          id?: string | null
        }
        Update: {
          avatar_url?: string | null
          display_name?: string | null
          handle?: string | null
          id?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      acquire_ppv_session: {
        Args: {
          _country: string
          _order_id: string
          _session_id: string
          _start: boolean
          _user_id: string
        }
        Returns: boolean
      }
      audience_hit: {
        Args: {
          _action: string
          _amount?: number
          _period: string
          _visitor: string
        }
        Returns: number
      }
      billing_admin_decide: {
        Args: { _approve: boolean; _order_id: string; _reason?: string }
        Returns: undefined
      }
      billing_admin_orders: {
        Args: { _before?: string; _search?: string; _status?: string }
        Returns: {
          amount_minor: number
          created_at: string
          currency: string
          email: string
          id: string
          kind: string
          period_end: string
          plan_id: string
          provider: string
          reference: string
          refund_reason: string
          sandbox: boolean
          status: string
        }[]
      }
      billing_admin_overview: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      billing_admin_payments: {
        Args: { _before?: string; _search?: string; _status?: string }
        Returns: {
          amount_minor: number
          created_at: string
          currency: string
          email: string
          has_proof: boolean
          id: string
          note: string
          payer_kingschat: string
          payer_name: string
          period_end: string
          plan_id: string
          provider: string
          reference: string
          status: string
        }[]
      }
      billing_admin_price: {
        Args: { _esp: number; _plan_id: string; _usd: number }
        Returns: number
      }
      billing_admin_refund: {
        Args: { _order_id: string; _reason: string }
        Returns: undefined
      }
      billing_admin_save: {
        Args: { _card: boolean; _espees: boolean; _open: boolean }
        Returns: undefined
      }
      billing_admin_set_price: {
        Args: { _esp: number; _plan_id: string }
        Returns: number
      }
      billing_admin_settings: {
        Args: {
          _espees: boolean
          _open: boolean
          _username: string
          _wallet: string
        }
        Returns: undefined
      }
      billing_apply_google: {
        Args: {
          _amount: number
          _auto_renew: boolean
          _currency: string
          _expires_at: string
          _order_ref: string
          _plan_id: string
          _replaces?: string
          _sandbox: boolean
          _token_hash: string
          _user_id: string
        }
        Returns: undefined
      }
      billing_draft_statements: {
        Args: { _currency: string; _fees: number; _month: string }
        Returns: number
      }
      billing_due_renewals: { Args: { _limit: number }; Returns: string[] }
      billing_email_hash: { Args: { _user_id: string }; Returns: string }
      billing_forget_user: { Args: { _user_id: string }; Returns: undefined }
      billing_housekeeping: { Args: Record<PropertyKey, never>; Returns: Json }
      billing_is_open: { Args: Record<PropertyKey, never>; Returns: boolean }
      billing_lock: { Args: { _user_id: string }; Returns: undefined }
      billing_mine: { Args: Record<PropertyKey, never>; Returns: Json }
      billing_money: {
        Args: { _currency: string; _minor: number }
        Returns: string
      }
      billing_month_income: {
        Args: { _month: string }
        Returns: {
          currency: string
          gross_minor: number
          known_fees_minor: number
          missing_fees: number
          payments: number
          refunds_minor: number
        }[]
      }
      billing_offer: { Args: Record<PropertyKey, never>; Returns: Json }
      billing_paid_until: { Args: { _user_id: string }; Returns: string }
      billing_plan_name: { Args: { _plan_id: string }; Returns: string }
      billing_prepare_order: {
        Args: {
          _plan_id: string
          _provider: string
          _reference: string
          _renews: boolean
          _sandbox: boolean
          _user_id: string
        }
        Returns: {
          amount_minor: number
          checkout_expires_at: string
          checkout_url: string | null
          created_at: string
          currency: string
          decided_at: string | null
          decided_by: string | null
          decline_reason: string | null
          fee_minor: number | null
          id: string
          kind: string
          months: number
          paid_at: string | null
          payer_kingschat: string | null
          payer_name: string | null
          period_end: string | null
          period_start: string | null
          plan_id: string
          proof_hash: string | null
          proof_path: string | null
          provider: string
          provider_ref: string | null
          reference: string
          refund_reason: string | null
          refunded_at: string | null
          refunded_by: string | null
          renewal_consent_at: string | null
          renews: boolean
          renews_from: string | null
          sandbox: boolean
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "billing_orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      billing_prepare_renewal: {
        Args: { _reference: string; _user_id: string }
        Returns: {
          amount_minor: number
          order_id: string
          reference: string
          sandbox: boolean
          token_id: string
        }[]
      }
      billing_require_owner: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      billing_revoke_order: {
        Args: { _by: string; _order_id: string; _reason: string }
        Returns: undefined
      }
      billing_save_card: {
        Args: { _label: string; _order_id: string; _token_id: string }
        Returns: undefined
      }
      billing_set_renewal: { Args: { _on: boolean }; Returns: undefined }
      billing_settle_order: {
        Args: {
          _amount: number
          _currency: string
          _fee?: number
          _order_id: string
          _reference: string
          _user_id: string
        }
        Returns: string
      }
      billing_start_trial: { Args: Record<PropertyKey, never>; Returns: string }
      billing_submit_espees: {
        Args: {
          _kingschat: string
          _name: string
          _plan_id: string
          _proof_hash: string
          _proof_path: string
          _user_id: string
        }
        Returns: string
      }
      billing_tell: {
        Args: { _body: string; _title: string; _user_id: string }
        Returns: undefined
      }
      billing_void_google: {
        Args: { _order_ref: string; _token_hash: string }
        Returns: undefined
      }
      can_manage_channel: {
        Args: { _channel_id: string; _user_id: string }
        Returns: boolean
      }
      can_read_lyrics: { Args: Record<PropertyKey, never>; Returns: boolean }
      can_read_ppv_finance: { Args: { _order_id: string }; Returns: boolean }
      can_see_channel_contact: {
        Args: { _channel_id: string }
        Returns: boolean
      }
      channel_follower_count: { Args: { _channel_id: string }; Returns: number }
      channel_view_stats: {
        Args: { _channel_id: string; _days?: number }
        Returns: {
          channel_id: string
          service: string
          streams: number
          title_id: string
          unique_viewers: number
          views: number
          watch_seconds: number
        }[]
      }
      claim_ppv_checkout: { Args: { _order_id: string }; Returns: boolean }
      confirm_ppv_payment: {
        Args: {
          _amount: number
          _currency: string
          _order_id: string
          _reference: string
          _sandbox: boolean
        }
        Returns: string
      }
      consume_ppv_request: {
        Args: { _action: string; _user_id: string }
        Returns: boolean
      }
      featured_on_demand_rankings: {
        Args: Record<PropertyKey, never>
        Returns: {
          plays: number
          slug: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_staff: {
        Args: { _area: string; _editors: boolean; _user_id: string }
        Returns: boolean
      }
      music_answer_invite: {
        Args: { _accept: boolean; _id: string }
        Returns: undefined
      }
      music_begin_play: {
        Args: {
          _country: string
          _paid_plan: boolean
          _source: string
          _track_id: string
          _user_id: string
        }
        Returns: string
      }
      music_can_run_team: { Args: { _artist_id: string }; Returns: boolean }
      music_cancel_invite: { Args: { _id: string }; Returns: undefined }
      music_editable_album_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      music_editable_track_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      music_finish_play: {
        Args: { _session_id: string; _user_id: string }
        Returns: boolean
      }
      music_invite_team: {
        Args: { _artist_id: string; _email: string; _role: string }
        Returns: undefined
      }
      music_is_live: { Args: Record<PropertyKey, never>; Returns: boolean }
      music_my_artist_ids: { Args: { _can_edit?: boolean }; Returns: string[] }
      music_my_invites: {
        Args: Record<PropertyKey, never>
        Returns: {
          artist_name: string
          id: string
          role: string
        }[]
      }
      music_notify_followers: { Args: { _album_id: string }; Returns: number }
      music_numbers: {
        Args: { _artist_id: string; _days: number }
        Returns: Json
      }
      music_payment_passed: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      music_pending_invites: {
        Args: { _artist_id: string }
        Returns: {
          email: string
          expires_at: string
          id: string
          role: string
        }[]
      }
      music_playback_facts: {
        Args: { _track_id: string; _user_id: string }
        Returns: {
          access: string
          audio_path: string
          blocked_countries: string[]
          can_upload: boolean
          duration_seconds: number
          is_admin: boolean
          is_own: boolean
          is_public: boolean
          preview_path: string
        }[]
      }
      music_popular_tracks: {
        Args: Record<PropertyKey, never>
        Returns: {
          plays: number
          track_id: string
        }[]
      }
      music_public_album_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      music_public_artist_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      music_public_track_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      music_require_decision: {
        Args: { _approve: boolean; _reason: string }
        Returns: undefined
      }
      music_review_application: {
        Args: {
          _approve: boolean
          _artist_id: string
          _id: string
          _reason: string
        }
        Returns: undefined
      }
      music_review_feature: {
        Args: { _approve: boolean; _id: string; _reason: string }
        Returns: undefined
      }
      music_review_playlist_revision: {
        Args: { _approve: boolean; _id: string; _reason: string }
        Returns: undefined
      }
      music_review_revision: {
        Args: { _approve: boolean; _id: string; _reason: string }
        Returns: undefined
      }
      music_set_team_member: {
        Args: { _artist_id: string; _email: string; _role: string }
        Returns: undefined
      }
      music_team: {
        Args: { _artist_id: string }
        Returns: {
          email: string
          role: string
          user_id: string
        }[]
      }
      music_tell_admins: {
        Args: { _body: string; _title: string }
        Returns: undefined
      }
      music_tell_artist: {
        Args: { _artist_id: string; _body: string; _title: string }
        Returns: undefined
      }
      notify_channel_followers: {
        Args: {
          _body: string
          _channel_id: string
          _image: string
          _kind: string
          _link: string
          _title: string
        }
        Returns: undefined
      }
      ppv_playback_gate: {
        Args: { _order_id: string; _user_id: string }
        Returns: {
          access_expires_at: string
          sandbox: boolean
          stream_uid: string
        }[]
      }
      premium_address: {
        Args: { _item_id: string; _kind: string; _user_id: string }
        Returns: {
          allowed: boolean
          stream_url: string
        }[]
      }
      prepare_ppv_order: {
        Args: { _event_id: string; _reference: string; _user_id: string }
        Returns: {
          access_expires_at: string
          access_starts_at: string
          amount_minor: number
          checkout_claimed_at: string | null
          checkout_expires_at: string
          checkout_url: string | null
          commission_bps: number
          created_at: string
          currency: string
          event_id: string
          id: string
          payment_state: string
          provider: string
          reference: string
          refunded_at: string | null
          sandbox: boolean
          status: string
          user_id: string
          verified_at: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "ppv_orders"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      public_ppv_event: {
        Args: { _id: string }
        Returns: {
          channel_name: string
          channel_slug: string
          description: string
          duration_minutes: number
          event_type: string
          id: string
          poster_url: string
          price_ngn_minor: number
          price_usd_minor: number
          rental_start_days: number
          replay_hours: number
          starts_at: string
          title: string
        }[]
      }
      public_ppv_events: {
        Args: Record<PropertyKey, never>
        Returns: {
          channel_name: string
          channel_slug: string
          description: string
          duration_minutes: number
          event_type: string
          id: string
          poster_url: string
          price_ngn_minor: number
          price_usd_minor: number
          rental_start_days: number
          replay_hours: number
          sales_open: boolean
          starts_at: string
          title: string
        }[]
      }
      public_ppv_sales: { Args: { _event_id: string }; Returns: boolean }
      public_ppv_sales_schedule: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          sales_starts_at: string
        }[]
      }
      public_ppv_spotlight_ids: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
        }[]
      }
      record_audience_event: {
        Args: {
          _channel?: string
          _city?: string
          _country?: string
          _creator?: string
          _kind: string
          _platform?: string
          _service?: string
          _session?: string
          _target_type: string
          _title?: string
          _visitor: string
        }
        Returns: boolean
      }
      review_ppv_payment: { Args: { _order_id: string }; Returns: undefined }
      review_ppv_spotlight: {
        Args: { _approve: boolean; _note: string; _request_id: string }
        Returns: undefined
      }
      set_content_access: {
        Args: { _access: string; _ids: string[]; _kind: string }
        Returns: number
      }
      trending_on_demand_rankings: {
        Args: Record<PropertyKey, never>
        Returns: {
          plays: number
          slug: string
        }[]
      }
      viewer_plan: { Args: { _user_id: string }; Returns: string }
    }
    Enums: {
      app_role:
        | "viewer"
        | "creator"
        | "admin"
        | "lettflix_admin"
        | "lettflix_editor"
        | "music_admin"
        | "music_editor"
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
      app_role: [
        "viewer",
        "creator",
        "admin",
        "lettflix_admin",
        "lettflix_editor",
        "music_admin",
        "music_editor",
      ],
    },
  },
} as const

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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      admin_agent_messages: {
        Row: {
          created_at: string
          helper: string
          id: string
          message: NonNullable<Json>
          msg_id: string
          role: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          helper: string
          id?: string
          message: NonNullable<Json>
          msg_id: string
          role: string
        }
        Update: {
          created_at?: string
          helper?: string
          id?: string
          message?: NonNullable<Json>
          msg_id?: string
          role?: string
        }
        Relationships: []
      }
      admin_agent_notes: {
        Row: {
          active: boolean
          created_at: string
          helper: string
          id: string
          note: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          helper: string
          id?: string
          note: string
        }
        Update: {
          active?: boolean
          created_at?: string
          helper?: string
          id?: string
          note?: string
        }
        Relationships: []
      }
      agent_learnings: {
        Row: {
          active: boolean
          context: string | null
          created_at: string
          created_by: string | null
          feedback: string
          id: string
          kind: string
          learning: string | null
          skill: string
          topic: string | null
          updated_at: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          context?: string | null
          created_at?: string
          created_by?: string | null
          feedback: string
          id?: string
          kind?: string
          learning?: string | null
          skill?: string
          topic?: string | null
          updated_at?: string
          weight?: number
        }
        Update: {
          active?: boolean
          context?: string | null
          created_at?: string
          created_by?: string | null
          feedback?: string
          id?: string
          kind?: string
          learning?: string | null
          skill?: string
          topic?: string | null
          updated_at?: string
          weight?: number
        }
        Relationships: []
      }
      ar_sessions: {
        Row: {
          created_at: string
          id: string
          product_id: string | null
          room_image_url: string | null
          session_type: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          product_id?: string | null
          room_image_url?: string | null
          session_type: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          product_id?: string | null
          room_image_url?: string | null
          session_type?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ar_sessions_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "designer_products"
            referencedColumns: ["id"]
          },
        ]
      }
      au_keepsake_email_optins: {
        Row: {
          created_at: string
          email: string
          id: string
          ip_hash: string
          preview_id: string
          reminder_due_at: string
          reminder_sent_at: string | null
          reminder_skipped_reason: string | null
          sent_at: string | null
          token: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          ip_hash: string
          preview_id: string
          reminder_due_at: string
          reminder_sent_at?: string | null
          reminder_skipped_reason?: string | null
          sent_at?: string | null
          token?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          ip_hash?: string
          preview_id?: string
          reminder_due_at?: string
          reminder_sent_at?: string | null
          reminder_skipped_reason?: string | null
          sent_at?: string | null
          token?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "au_keepsake_email_optins_preview_id_fkey"
            columns: ["preview_id"]
            isOneToOne: false
            referencedRelation: "au_keepsake_previews"
            referencedColumns: ["id"]
          },
        ]
      }
      au_keepsake_orders: {
        Row: {
          approved_at: string
          confirmation_email_sent_at: string | null
          created_at: string
          currency: string
          customer_email: string
          customer_name: string
          customer_phone: string
          design_file_path: string
          design_path: string
          dispatch_estimate: string
          frame_color: string | null
          id: string
          items: NonNullable<Json>
          keepsake_fulfillment_status: string
          keepsake_sent_at: string | null
          meta_capi_sent_at: string | null
          meta_tracking: Json | null
          paid_at: string | null
          preview_id: string
          preview_image_url: string
          provider_order_id: string | null
          provider_payment_id: string | null
          sculpture_fulfillment_status: string
          sculpture_preview_id: string | null
          sculpture_preview_url: string | null
          sculpture_sent_at: string | null
          sculpture_tracking_number: string | null
          shipping_address: NonNullable<Json>
          status: string
          total_aud: number
          tracking_number: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at: string
          confirmation_email_sent_at?: string | null
          created_at?: string
          currency?: string
          customer_email: string
          customer_name: string
          customer_phone?: string
          design_file_path: string
          design_path: string
          dispatch_estimate: string
          frame_color?: string | null
          id?: string
          items: NonNullable<Json>
          keepsake_fulfillment_status?: string
          keepsake_sent_at?: string | null
          meta_capi_sent_at?: string | null
          meta_tracking?: Json | null
          paid_at?: string | null
          preview_id: string
          preview_image_url: string
          provider_order_id?: string | null
          provider_payment_id?: string | null
          sculpture_fulfillment_status?: string
          sculpture_preview_id?: string | null
          sculpture_preview_url?: string | null
          sculpture_sent_at?: string | null
          sculpture_tracking_number?: string | null
          shipping_address: NonNullable<Json>
          status?: string
          total_aud: number
          tracking_number?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          approved_at?: string
          confirmation_email_sent_at?: string | null
          created_at?: string
          currency?: string
          customer_email?: string
          customer_name?: string
          customer_phone?: string
          design_file_path?: string
          design_path?: string
          dispatch_estimate?: string
          frame_color?: string | null
          id?: string
          items?: NonNullable<Json>
          keepsake_fulfillment_status?: string
          keepsake_sent_at?: string | null
          meta_capi_sent_at?: string | null
          meta_tracking?: Json | null
          paid_at?: string | null
          preview_id?: string
          preview_image_url?: string
          provider_order_id?: string | null
          provider_payment_id?: string | null
          sculpture_fulfillment_status?: string
          sculpture_preview_id?: string | null
          sculpture_preview_url?: string | null
          sculpture_sent_at?: string | null
          sculpture_tracking_number?: string | null
          shipping_address?: NonNullable<Json>
          status?: string
          total_aud?: number
          tracking_number?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "au_keepsake_orders_preview_id_fkey"
            columns: ["preview_id"]
            isOneToOne: false
            referencedRelation: "au_keepsake_previews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "au_keepsake_orders_sculpture_preview_id_fkey"
            columns: ["sculpture_preview_id"]
            isOneToOne: false
            referencedRelation: "originals_previews"
            referencedColumns: ["id"]
          },
        ]
      }
      au_keepsake_previews: {
        Row: {
          approved_at: string | null
          created_at: string
          design_file_path: string
          design_path: string
          id: string
          image_height: number | null
          image_width: number | null
          ip_hash: string
          low_resolution: boolean
          pet_name: string
          photo_screen: string | null
          preview_image_url: string
          sculpture_preview_id: string | null
          sculpture_preview_url: string | null
          source_paths: string[]
          tweak: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          created_at?: string
          design_file_path: string
          design_path: string
          id?: string
          image_height?: number | null
          image_width?: number | null
          ip_hash: string
          low_resolution?: boolean
          pet_name?: string
          photo_screen?: string | null
          preview_image_url: string
          sculpture_preview_id?: string | null
          sculpture_preview_url?: string | null
          source_paths?: string[]
          tweak?: string
          user_id?: string | null
        }
        Update: {
          approved_at?: string | null
          created_at?: string
          design_file_path?: string
          design_path?: string
          id?: string
          image_height?: number | null
          image_width?: number | null
          ip_hash?: string
          low_resolution?: boolean
          pet_name?: string
          photo_screen?: string | null
          preview_image_url?: string
          sculpture_preview_id?: string | null
          sculpture_preview_url?: string | null
          source_paths?: string[]
          tweak?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "au_keepsake_previews_sculpture_preview_id_fkey"
            columns: ["sculpture_preview_id"]
            isOneToOne: false
            referencedRelation: "originals_previews"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          created_at: string
          id: string
          metadata: Json | null
          record_id: string | null
          table_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: string
          metadata?: Json | null
          record_id?: string | null
          table_name: string
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          record_id?: string | null
          table_name?: string
          user_id?: string
        }
        Relationships: []
      }
      blocked_visitors: {
        Row: {
          created_at: string
          id: string
          ip_hash: string | null
          reason: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ip_hash?: string | null
          reason?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          ip_hash?: string | null
          reason?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      brand_reviews: {
        Row: {
          author_email: string | null
          author_location: string | null
          author_name: string
          body: string
          complimentary: boolean
          created_at: string
          id: string
          photo_url: string | null
          rating: number
          status: string
          title: string | null
          verified_purchase: boolean
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          author_email?: string | null
          author_location?: string | null
          author_name: string
          body: string
          complimentary?: boolean
          created_at?: string
          id?: string
          photo_url?: string | null
          rating: number
          status?: string
          title?: string | null
          verified_purchase?: boolean
          video_url?: string | null
        }
        Update: {
          author_email?: string | null
          author_location?: string | null
          author_name?: string
          body?: string
          complimentary?: boolean
          created_at?: string
          id?: string
          photo_url?: string | null
          rating?: number
          status?: string
          title?: string | null
          verified_purchase?: boolean
          video_url?: string | null
        }
        Relationships: []
      }
      cart: {
        Row: {
          created_at: string
          customizations: Json | null
          id: string
          product_id: string
          quantity: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customizations?: Json | null
          id?: string
          product_id: string
          quantity?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          customizations?: Json | null
          id?: string
          product_id?: string
          quantity?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cart_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "designer_products"
            referencedColumns: ["id"]
          },
        ]
      }
      commission_tiers: {
        Row: {
          commission_rate: number
          created_at: string
          id: string
          max_sales: number | null
          min_sales: number
          tier_name: string
        }
        ComputedFields: never
        Insert: {
          commission_rate: number
          created_at?: string
          id?: string
          max_sales?: number | null
          min_sales: number
          tier_name: string
        }
        Update: {
          commission_rate?: number
          created_at?: string
          id?: string
          max_sales?: number | null
          min_sales?: number
          tier_name?: string
        }
        Relationships: []
      }
      company_config: {
        Row: {
          address: string
          city: string
          created_at: string
          email: string
          gstin: string
          id: string
          legal_name: string
          logo_url: string | null
          phone: string
          pincode: string
          state: string
          trade_name: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address: string
          city: string
          created_at?: string
          email: string
          gstin: string
          id?: string
          legal_name: string
          logo_url?: string | null
          phone: string
          pincode: string
          state: string
          trade_name?: string | null
          updated_at?: string
        }
        Update: {
          address?: string
          city?: string
          created_at?: string
          email?: string
          gstin?: string
          id?: string
          legal_name?: string
          logo_url?: string | null
          phone?: string
          pincode?: string
          state?: string
          trade_name?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      contact_submissions: {
        Row: {
          created_at: string
          email: string
          first_name: string
          id: string
          last_name: string
          message: string
          read: boolean
          subject: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          first_name: string
          id?: string
          last_name: string
          message: string
          read?: boolean
          subject: string
        }
        Update: {
          created_at?: string
          email?: string
          first_name?: string
          id?: string
          last_name?: string
          message?: string
          read?: boolean
          subject?: string
        }
        Relationships: []
      }
      credit_purchases: {
        Row: {
          amount: number
          created_at: string
          credits: number
          currency: string
          environment: string
          id: string
          price_id: string
          stripe_session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          credits: number
          currency: string
          environment?: string
          id?: string
          price_id: string
          stripe_session_id: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          credits?: number
          currency?: string
          environment?: string
          id?: string
          price_id?: string
          stripe_session_id?: string
          user_id?: string
        }
        Relationships: []
      }
      credit_transactions: {
        Row: {
          amount: number
          created_at: string
          description: string | null
          id: string
          metadata: Json | null
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          description?: string | null
          id?: string
          metadata?: Json | null
          type: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          description?: string | null
          id?: string
          metadata?: Json | null
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      currency_rates: {
        Row: {
          base_currency: string
          created_at: string
          id: string
          last_updated: string
          rate: number
          target_currency: string
        }
        ComputedFields: never
        Insert: {
          base_currency?: string
          created_at?: string
          id?: string
          last_updated?: string
          rate: number
          target_currency: string
        }
        Update: {
          base_currency?: string
          created_at?: string
          id?: string
          last_updated?: string
          rate?: number
          target_currency?: string
        }
        Relationships: []
      }
      design_hashes: {
        Row: {
          created_at: string
          id: string
          image_hash: string
          product_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_hash: string
          product_id: string
        }
        Update: {
          created_at?: string
          id?: string
          image_hash?: string
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "design_hashes_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "designer_products"
            referencedColumns: ["id"]
          },
        ]
      }
      design_listings: {
        Row: {
          created_at: string
          featured_fee_amount: number | null
          featured_until: string | null
          id: string
          is_featured: boolean
          listing_fee_amount: number | null
          listing_fee_paid: boolean
          product_id: string
          three_d_fee_amount: number | null
          three_d_fee_paid: boolean
          three_d_generated_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          featured_fee_amount?: number | null
          featured_until?: string | null
          id?: string
          is_featured?: boolean
          listing_fee_amount?: number | null
          listing_fee_paid?: boolean
          product_id: string
          three_d_fee_amount?: number | null
          three_d_fee_paid?: boolean
          three_d_generated_at?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          featured_fee_amount?: number | null
          featured_until?: string | null
          id?: string
          is_featured?: boolean
          listing_fee_amount?: number | null
          listing_fee_paid?: boolean
          product_id?: string
          three_d_fee_amount?: number | null
          three_d_fee_paid?: boolean
          three_d_generated_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "design_listings_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "designer_products"
            referencedColumns: ["id"]
          },
        ]
      }
      design_messages: {
        Row: {
          content: string | null
          created_at: string
          id: string
          image_urls: NonNullable<Json>
          metadata: NonNullable<Json>
          role: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          created_at?: string
          id?: string
          image_urls?: NonNullable<Json>
          metadata?: NonNullable<Json>
          role: string
          session_id: string
        }
        Update: {
          content?: string | null
          created_at?: string
          id?: string
          image_urls?: NonNullable<Json>
          metadata?: NonNullable<Json>
          role?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "design_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "design_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      design_sessions: {
        Row: {
          active_image_url: string | null
          category: string | null
          created_at: string
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active_image_url?: string | null
          category?: string | null
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          active_image_url?: string | null
          category?: string | null
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      designer_bank_details: {
        Row: {
          bank_account_holder_name: string | null
          bank_account_number: string | null
          bank_country: string | null
          bank_details_verified: boolean | null
          bank_iban: string | null
          bank_ifsc_code: string | null
          bank_routing_number: string | null
          bank_swift_code: string | null
          created_at: string
          designer_id: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bank_account_holder_name?: string | null
          bank_account_number?: string | null
          bank_country?: string | null
          bank_details_verified?: boolean | null
          bank_iban?: string | null
          bank_ifsc_code?: string | null
          bank_routing_number?: string | null
          bank_swift_code?: string | null
          created_at?: string
          designer_id: string
          id?: string
          updated_at?: string
        }
        Update: {
          bank_account_holder_name?: string | null
          bank_account_number?: string | null
          bank_country?: string | null
          bank_details_verified?: boolean | null
          bank_iban?: string | null
          bank_ifsc_code?: string | null
          bank_routing_number?: string | null
          bank_swift_code?: string | null
          created_at?: string
          designer_id?: string
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "designer_bank_details_designer_id_fkey"
            columns: ["designer_id"]
            isOneToOne: true
            referencedRelation: "designer_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      designer_earnings: {
        Row: {
          commission_amount: number
          country: string | null
          created_at: string
          currency: string | null
          designer_id: string
          id: string
          order_id: string | null
          paid_at: string | null
          product_id: string
          royalty_amount: number
          royalty_percentage: number
          sale_amount: number
          status: string
        }
        ComputedFields: never
        Insert: {
          commission_amount: number
          country?: string | null
          created_at?: string
          currency?: string | null
          designer_id: string
          id?: string
          order_id?: string | null
          paid_at?: string | null
          product_id: string
          royalty_amount: number
          royalty_percentage?: number
          sale_amount: number
          status?: string
        }
        Update: {
          commission_amount?: number
          country?: string | null
          created_at?: string
          currency?: string | null
          designer_id?: string
          id?: string
          order_id?: string | null
          paid_at?: string | null
          product_id?: string
          royalty_amount?: number
          royalty_percentage?: number
          sale_amount?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "designer_earnings_designer_id_fkey"
            columns: ["designer_id"]
            isOneToOne: false
            referencedRelation: "designer_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "designer_earnings_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "designer_earnings_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "designer_products"
            referencedColumns: ["id"]
          },
        ]
      }
      designer_follows: {
        Row: {
          created_at: string
          designer_id: string
          follower_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          designer_id: string
          follower_id: string
          id?: string
        }
        Update: {
          created_at?: string
          designer_id?: string
          follower_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "designer_follows_designer_id_fkey"
            columns: ["designer_id"]
            isOneToOne: false
            referencedRelation: "designer_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      designer_products: {
        Row: {
          angle_views: Json | null
          auto_pricing_enabled: boolean | null
          available_finishes: Json | null
          available_sizes: Json | null
          base_price: number
          category: string
          created_at: string
          current_discount_level: number | null
          description: string | null
          designer_id: string
          designer_price: number
          dimensions: Json | null
          dimensions_verified: boolean
          id: string
          image_url: string | null
          lead_time_days: number | null
          manufacturing_method: string
          materials_description: string | null
          model_url: string | null
          name: string
          original_designer_price: number | null
          price_reduction_date: string | null
          pricing_calculated_at: string | null
          pricing_complexity: string | null
          pricing_per_cubic_foot: number | null
          pricing_reasoning: string | null
          print_file_url: string | null
          production_region: string
          rejection_reason: string | null
          shopify_product_id: string | null
          shopify_sync_error: string | null
          shopify_synced_at: string | null
          shopify_variant_id: string | null
          slant3d_filament: string
          slant3d_price_usd: number | null
          slant3d_quote_error: string | null
          slant3d_quoted_at: string | null
          slug: string | null
          status: string
          studio_image_at: string | null
          studio_image_error: string | null
          studio_image_url: string | null
          studio_shopify_media_id: string | null
          total_sales: number
          updated_at: string
          weight: number | null
        }
        ComputedFields: never
        Insert: {
          angle_views?: Json | null
          auto_pricing_enabled?: boolean | null
          available_finishes?: Json | null
          available_sizes?: Json | null
          base_price: number
          category: string
          created_at?: string
          current_discount_level?: number | null
          description?: string | null
          designer_id: string
          designer_price: number
          dimensions?: Json | null
          dimensions_verified?: boolean
          id?: string
          image_url?: string | null
          lead_time_days?: number | null
          manufacturing_method?: string
          materials_description?: string | null
          model_url?: string | null
          name: string
          original_designer_price?: number | null
          price_reduction_date?: string | null
          pricing_calculated_at?: string | null
          pricing_complexity?: string | null
          pricing_per_cubic_foot?: number | null
          pricing_reasoning?: string | null
          print_file_url?: string | null
          production_region?: string
          rejection_reason?: string | null
          shopify_product_id?: string | null
          shopify_sync_error?: string | null
          shopify_synced_at?: string | null
          shopify_variant_id?: string | null
          slant3d_filament?: string
          slant3d_price_usd?: number | null
          slant3d_quote_error?: string | null
          slant3d_quoted_at?: string | null
          slug?: string | null
          status?: string
          studio_image_at?: string | null
          studio_image_error?: string | null
          studio_image_url?: string | null
          studio_shopify_media_id?: string | null
          total_sales?: number
          updated_at?: string
          weight?: number | null
        }
        Update: {
          angle_views?: Json | null
          auto_pricing_enabled?: boolean | null
          available_finishes?: Json | null
          available_sizes?: Json | null
          base_price?: number
          category?: string
          created_at?: string
          current_discount_level?: number | null
          description?: string | null
          designer_id?: string
          designer_price?: number
          dimensions?: Json | null
          dimensions_verified?: boolean
          id?: string
          image_url?: string | null
          lead_time_days?: number | null
          manufacturing_method?: string
          materials_description?: string | null
          model_url?: string | null
          name?: string
          original_designer_price?: number | null
          price_reduction_date?: string | null
          pricing_calculated_at?: string | null
          pricing_complexity?: string | null
          pricing_per_cubic_foot?: number | null
          pricing_reasoning?: string | null
          print_file_url?: string | null
          production_region?: string
          rejection_reason?: string | null
          shopify_product_id?: string | null
          shopify_sync_error?: string | null
          shopify_synced_at?: string | null
          shopify_variant_id?: string | null
          slant3d_filament?: string
          slant3d_price_usd?: number | null
          slant3d_quote_error?: string | null
          slant3d_quoted_at?: string | null
          slug?: string | null
          status?: string
          studio_image_at?: string | null
          studio_image_error?: string | null
          studio_image_url?: string | null
          studio_shopify_media_id?: string | null
          total_sales?: number
          updated_at?: string
          weight?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "designer_products_designer_id_fkey"
            columns: ["designer_id"]
            isOneToOne: false
            referencedRelation: "designer_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      designer_profiles: {
        Row: {
          cover_image_url: string | null
          created_at: string
          design_background: string | null
          email: string
          furniture_interests: string | null
          id: string
          is_house: boolean
          name: string
          phone_number: string | null
          plan_tier: string
          portfolio_url: string | null
          profile_picture_url: string | null
          slug: string | null
          status: string
          terms_accepted: boolean
          terms_accepted_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cover_image_url?: string | null
          created_at?: string
          design_background?: string | null
          email: string
          furniture_interests?: string | null
          id?: string
          is_house?: boolean
          name: string
          phone_number?: string | null
          plan_tier?: string
          portfolio_url?: string | null
          profile_picture_url?: string | null
          slug?: string | null
          status?: string
          terms_accepted?: boolean
          terms_accepted_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          cover_image_url?: string | null
          created_at?: string
          design_background?: string | null
          email?: string
          furniture_interests?: string | null
          id?: string
          is_house?: boolean
          name?: string
          phone_number?: string | null
          plan_tier?: string
          portfolio_url?: string | null
          profile_picture_url?: string | null
          slug?: string | null
          status?: string
          terms_accepted?: boolean
          terms_accepted_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      early_access_signups: {
        Row: {
          category: string
          created_at: string
          email: string | null
          id: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          email?: string | null
          id?: string
          whatsapp?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          email?: string | null
          id?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      experiment_events: {
        Row: {
          created_at: string
          event: string
          experiment: string
          id: string
          metadata: NonNullable<Json>
          session_id: string
          sku_slug: string | null
          variant: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event: string
          experiment: string
          id?: string
          metadata?: NonNullable<Json>
          session_id: string
          sku_slug?: string | null
          variant: string
        }
        Update: {
          created_at?: string
          event?: string
          experiment?: string
          id?: string
          metadata?: NonNullable<Json>
          session_id?: string
          sku_slug?: string | null
          variant?: string
        }
        Relationships: []
      }
      feed_post_likes: {
        Row: {
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "feed_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_post_saves: {
        Row: {
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_post_saves_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "feed_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_posts: {
        Row: {
          comments_count: number
          content: string | null
          created_at: string
          designer_id: string
          id: string
          image_url: string | null
          image_urls: Json | null
          likes_count: number
          metadata: Json | null
          post_type: string
          title: string
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          comments_count?: number
          content?: string | null
          created_at?: string
          designer_id: string
          id?: string
          image_url?: string | null
          image_urls?: Json | null
          likes_count?: number
          metadata?: Json | null
          post_type: string
          title: string
          updated_at?: string
          visibility?: string
        }
        Update: {
          comments_count?: number
          content?: string | null
          created_at?: string
          designer_id?: string
          id?: string
          image_url?: string | null
          image_urls?: Json | null
          likes_count?: number
          metadata?: Json | null
          post_type?: string
          title?: string
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_posts_designer_id_fkey"
            columns: ["designer_id"]
            isOneToOne: false
            referencedRelation: "designer_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      gift_recommendations: {
        Row: {
          generated_at: string
          model: string | null
          page_key: string
          slugs: string[]
          source: string
        }
        ComputedFields: never
        Insert: {
          generated_at?: string
          model?: string | null
          page_key: string
          slugs?: string[]
          source: string
        }
        Update: {
          generated_at?: string
          model?: string | null
          page_key?: string
          slugs?: string[]
          source?: string
        }
        Relationships: []
      }
      manufacturing_intelligence: {
        Row: {
          captured_at: string
          category: string | null
          confidence: number
          created_at: string
          creator_name: string | null
          id: string
          learning: string | null
          maker: string
          metadata: Json | null
          order_ref: string | null
          process: string
          product_id: string | null
          product_name: string
          signal: string
          source: string
          stage: string
          value: string
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          category?: string | null
          confidence?: number
          created_at?: string
          creator_name?: string | null
          id?: string
          learning?: string | null
          maker: string
          metadata?: Json | null
          order_ref?: string | null
          process: string
          product_id?: string | null
          product_name: string
          signal: string
          source?: string
          stage: string
          value: string
        }
        Update: {
          captured_at?: string
          category?: string | null
          confidence?: number
          created_at?: string
          creator_name?: string | null
          id?: string
          learning?: string | null
          maker?: string
          metadata?: Json | null
          order_ref?: string | null
          process?: string
          product_id?: string | null
          product_name?: string
          signal?: string
          source?: string
          stage?: string
          value?: string
        }
        Relationships: []
      }
      manufacturing_tiers: {
        Row: {
          active: boolean
          created_at: string
          description: string | null
          example_products: string | null
          id: string
          manufacturing_method: string
          max_depth_mm: number
          max_height_mm: number
          max_overhang_deg: number
          max_width_mm: number
          min_wall_mm: number
          modular_allowed: boolean
          price_max_usd: number
          price_min_usd: number
          sort_order: number
          tier_key: string
          tier_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          description?: string | null
          example_products?: string | null
          id?: string
          manufacturing_method?: string
          max_depth_mm: number
          max_height_mm: number
          max_overhang_deg?: number
          max_width_mm: number
          min_wall_mm?: number
          modular_allowed?: boolean
          price_max_usd: number
          price_min_usd: number
          sort_order?: number
          tier_key: string
          tier_name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          description?: string | null
          example_products?: string | null
          id?: string
          manufacturing_method?: string
          max_depth_mm?: number
          max_height_mm?: number
          max_overhang_deg?: number
          max_width_mm?: number
          min_wall_mm?: number
          modular_allowed?: boolean
          price_max_usd?: number
          price_min_usd?: number
          sort_order?: number
          tier_key?: string
          tier_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          link: string | null
          message: string
          metadata: Json | null
          read: boolean
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          link?: string | null
          message: string
          metadata?: Json | null
          read?: boolean
          title: string
          type: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          link?: string | null
          message?: string
          metadata?: Json | null
          read?: boolean
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      order_items: {
        Row: {
          commission_amount: number
          commission_rate: number
          created_at: string
          customizations: Json | null
          designer_earnings: number
          designer_id: string | null
          designer_price: number
          id: string
          order_id: string
          price: number
          product_id: string | null
          quantity: number
        }
        ComputedFields: never
        Insert: {
          commission_amount: number
          commission_rate: number
          created_at?: string
          customizations?: Json | null
          designer_earnings: number
          designer_id?: string | null
          designer_price: number
          id?: string
          order_id: string
          price: number
          product_id?: string | null
          quantity: number
        }
        Update: {
          commission_amount?: number
          commission_rate?: number
          created_at?: string
          customizations?: Json | null
          designer_earnings?: number
          designer_id?: string | null
          designer_price?: number
          id?: string
          order_id?: string
          price?: number
          product_id?: string | null
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_designer_id_fkey"
            columns: ["designer_id"]
            isOneToOne: false
            referencedRelation: "designer_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "designer_products"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          cgst_amount: number | null
          created_at: string
          currency: string
          customer_gstin: string | null
          customer_state: string | null
          gst_rate: number | null
          id: string
          igst_amount: number | null
          invoice_date: string | null
          invoice_number: string | null
          payment_details: Json | null
          sgst_amount: number | null
          shipping_address: Json | null
          shopify_order_id: string | null
          status: string
          subtotal: number | null
          total_amount: number
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          cgst_amount?: number | null
          created_at?: string
          currency?: string
          customer_gstin?: string | null
          customer_state?: string | null
          gst_rate?: number | null
          id?: string
          igst_amount?: number | null
          invoice_date?: string | null
          invoice_number?: string | null
          payment_details?: Json | null
          sgst_amount?: number | null
          shipping_address?: Json | null
          shopify_order_id?: string | null
          status?: string
          subtotal?: number | null
          total_amount: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          cgst_amount?: number | null
          created_at?: string
          currency?: string
          customer_gstin?: string | null
          customer_state?: string | null
          gst_rate?: number | null
          id?: string
          igst_amount?: number | null
          invoice_date?: string | null
          invoice_number?: string | null
          payment_details?: Json | null
          sgst_amount?: number | null
          shipping_address?: Json | null
          shopify_order_id?: string | null
          status?: string
          subtotal?: number | null
          total_amount?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      originals_holdback_answers: {
        Row: {
          campaign: string | null
          created_at: string
          id: string
          other_text: string | null
          reason: string
          sku_slug: string | null
        }
        ComputedFields: never
        Insert: {
          campaign?: string | null
          created_at?: string
          id?: string
          other_text?: string | null
          reason: string
          sku_slug?: string | null
        }
        Update: {
          campaign?: string | null
          created_at?: string
          id?: string
          other_text?: string | null
          reason?: string
          sku_slug?: string | null
        }
        Relationships: []
      }
      originals_orders: {
        Row: {
          amount_usd: number
          carrier: string | null
          created_at: string
          customer_email: string | null
          delivered_at: string | null
          discount_usd: number
          engraved_at: string | null
          engraved_text: string | null
          engraving_meta: Json | null
          fulfillment_error: string | null
          group_id: string | null
          id: string
          meta_capi_sent_at: string | null
          meta_tracking: Json | null
          model_status: string | null
          model_task_id: string | null
          partner_cost_usd: number | null
          partner_order_id: string | null
          payment_provider: string
          personalization: NonNullable<Json>
          preview_id: string | null
          preview_image_url: string | null
          print_file_url: string | null
          production_status: string
          promo_code: string | null
          provider_order_id: string | null
          provider_payment_id: string | null
          quantity: number
          quote_source: string | null
          review_requested_at: string | null
          shipped_at: string | null
          shipping_address: Json | null
          shipping_notified_at: string | null
          size_key: string
          size_label: string | null
          sku_slug: string
          status: string
          stripe_session_id: string | null
          tracking_numbers: string[]
          updated_at: string
          user_id: string | null
          weight_grams: number | null
        }
        ComputedFields: never
        Insert: {
          amount_usd: number
          carrier?: string | null
          created_at?: string
          customer_email?: string | null
          delivered_at?: string | null
          discount_usd?: number
          engraved_at?: string | null
          engraved_text?: string | null
          engraving_meta?: Json | null
          fulfillment_error?: string | null
          group_id?: string | null
          id?: string
          meta_capi_sent_at?: string | null
          meta_tracking?: Json | null
          model_status?: string | null
          model_task_id?: string | null
          partner_cost_usd?: number | null
          partner_order_id?: string | null
          payment_provider?: string
          personalization?: NonNullable<Json>
          preview_id?: string | null
          preview_image_url?: string | null
          print_file_url?: string | null
          production_status?: string
          promo_code?: string | null
          provider_order_id?: string | null
          provider_payment_id?: string | null
          quantity?: number
          quote_source?: string | null
          review_requested_at?: string | null
          shipped_at?: string | null
          shipping_address?: Json | null
          shipping_notified_at?: string | null
          size_key: string
          size_label?: string | null
          sku_slug: string
          status?: string
          stripe_session_id?: string | null
          tracking_numbers?: string[]
          updated_at?: string
          user_id?: string | null
          weight_grams?: number | null
        }
        Update: {
          amount_usd?: number
          carrier?: string | null
          created_at?: string
          customer_email?: string | null
          delivered_at?: string | null
          discount_usd?: number
          engraved_at?: string | null
          engraved_text?: string | null
          engraving_meta?: Json | null
          fulfillment_error?: string | null
          group_id?: string | null
          id?: string
          meta_capi_sent_at?: string | null
          meta_tracking?: Json | null
          model_status?: string | null
          model_task_id?: string | null
          partner_cost_usd?: number | null
          partner_order_id?: string | null
          payment_provider?: string
          personalization?: NonNullable<Json>
          preview_id?: string | null
          preview_image_url?: string | null
          print_file_url?: string | null
          production_status?: string
          promo_code?: string | null
          provider_order_id?: string | null
          provider_payment_id?: string | null
          quantity?: number
          quote_source?: string | null
          review_requested_at?: string | null
          shipped_at?: string | null
          shipping_address?: Json | null
          shipping_notified_at?: string | null
          size_key?: string
          size_label?: string | null
          sku_slug?: string
          status?: string
          stripe_session_id?: string | null
          tracking_numbers?: string[]
          updated_at?: string
          user_id?: string | null
          weight_grams?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "originals_orders_preview_id_fkey"
            columns: ["preview_id"]
            isOneToOne: false
            referencedRelation: "originals_previews"
            referencedColumns: ["id"]
          },
        ]
      }
      originals_preview_emails: {
        Row: {
          color_key: string | null
          created_at: string
          email: string
          id: string
          ip_hash: string | null
          preview_id: string
          reminder_due_at: string
          reminder_sent_at: string | null
          reminder_skipped_reason: string | null
          sent_at: string | null
          size_key: string | null
          sku_slug: string
          token: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          color_key?: string | null
          created_at?: string
          email: string
          id?: string
          ip_hash?: string | null
          preview_id: string
          reminder_due_at: string
          reminder_sent_at?: string | null
          reminder_skipped_reason?: string | null
          sent_at?: string | null
          size_key?: string | null
          sku_slug: string
          token?: string
          user_id?: string | null
        }
        Update: {
          color_key?: string | null
          created_at?: string
          email?: string
          id?: string
          ip_hash?: string | null
          preview_id?: string
          reminder_due_at?: string
          reminder_sent_at?: string | null
          reminder_skipped_reason?: string | null
          sent_at?: string | null
          size_key?: string | null
          sku_slug?: string
          token?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "originals_preview_emails_preview_id_fkey"
            columns: ["preview_id"]
            isOneToOne: false
            referencedRelation: "originals_previews"
            referencedColumns: ["id"]
          },
        ]
      }
      originals_previews: {
        Row: {
          created_at: string
          engineering: Json | null
          feasibility: Json | null
          id: string
          ip_hash: string | null
          model_error: string | null
          model_status: string | null
          model_task_id: string | null
          personalization: NonNullable<Json>
          photo_screen: string | null
          preview_image_url: string | null
          print_file_url: string | null
          print_files: NonNullable<Json>
          sku_slug: string
          source_image_url: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          engineering?: Json | null
          feasibility?: Json | null
          id?: string
          ip_hash?: string | null
          model_error?: string | null
          model_status?: string | null
          model_task_id?: string | null
          personalization?: NonNullable<Json>
          photo_screen?: string | null
          preview_image_url?: string | null
          print_file_url?: string | null
          print_files?: NonNullable<Json>
          sku_slug: string
          source_image_url?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          engineering?: Json | null
          feasibility?: Json | null
          id?: string
          ip_hash?: string | null
          model_error?: string | null
          model_status?: string | null
          model_task_id?: string | null
          personalization?: NonNullable<Json>
          photo_screen?: string | null
          preview_image_url?: string | null
          print_file_url?: string | null
          print_files?: NonNullable<Json>
          sku_slug?: string
          source_image_url?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      originals_print_models: {
        Row: {
          active: boolean
          created_at: string
          filament: string | null
          id: string
          notes: string | null
          size_key: string
          sku_slug: string
          stl_url: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          filament?: string | null
          id?: string
          notes?: string | null
          size_key: string
          sku_slug: string
          stl_url: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          filament?: string | null
          id?: string
          notes?: string | null
          size_key?: string
          sku_slug?: string
          stl_url?: string
          updated_at?: string
        }
        Relationships: []
      }
      originals_promo_codes: {
        Row: {
          active: boolean
          admin_only: boolean
          allowed_emails: string[]
          amount_off_usd: number | null
          blind_ship: boolean
          code: string
          created_at: string
          description: string | null
          expires_at: string | null
          id: string
          max_redemptions: number | null
          min_subtotal_usd: number
          percent_off: number | null
          starts_at: string | null
          times_redeemed: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          admin_only?: boolean
          allowed_emails?: string[]
          amount_off_usd?: number | null
          blind_ship?: boolean
          code: string
          created_at?: string
          description?: string | null
          expires_at?: string | null
          id?: string
          max_redemptions?: number | null
          min_subtotal_usd?: number
          percent_off?: number | null
          starts_at?: string | null
          times_redeemed?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          admin_only?: boolean
          allowed_emails?: string[]
          amount_off_usd?: number | null
          blind_ship?: boolean
          code?: string
          created_at?: string
          description?: string | null
          expires_at?: string | null
          id?: string
          max_redemptions?: number | null
          min_subtotal_usd?: number
          percent_off?: number | null
          starts_at?: string | null
          times_redeemed?: number
          updated_at?: string
        }
        Relationships: []
      }
      originals_quotes: {
        Row: {
          created_at: string
          error: string | null
          feasible: boolean
          grams: number | null
          id: string
          landed_usd: number | null
          mbp_usd: number | null
          print_file_url: string
          print_usd: number | null
          retail_usd: number | null
          shipping_usd: number | null
          size_key: string
          sku_slug: string
          source: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          feasible?: boolean
          grams?: number | null
          id?: string
          landed_usd?: number | null
          mbp_usd?: number | null
          print_file_url: string
          print_usd?: number | null
          retail_usd?: number | null
          shipping_usd?: number | null
          size_key: string
          sku_slug: string
          source?: string
        }
        Update: {
          created_at?: string
          error?: string | null
          feasible?: boolean
          grams?: number | null
          id?: string
          landed_usd?: number | null
          mbp_usd?: number | null
          print_file_url?: string
          print_usd?: number | null
          retail_usd?: number | null
          shipping_usd?: number | null
          size_key?: string
          sku_slug?: string
          source?: string
        }
        Relationships: []
      }
      originals_reviews: {
        Row: {
          author_location: string | null
          author_name: string
          body: string
          created_at: string
          id: string
          photo_url: string | null
          rating: number
          sku_slug: string
          status: string
          title: string | null
          verified_purchase: boolean
        }
        ComputedFields: never
        Insert: {
          author_location?: string | null
          author_name: string
          body: string
          created_at?: string
          id?: string
          photo_url?: string | null
          rating: number
          sku_slug: string
          status?: string
          title?: string | null
          verified_purchase?: boolean
        }
        Update: {
          author_location?: string | null
          author_name?: string
          body?: string
          created_at?: string
          id?: string
          photo_url?: string | null
          rating?: number
          sku_slug?: string
          status?: string
          title?: string | null
          verified_purchase?: boolean
        }
        Relationships: []
      }
      originals_trade_accounts: {
        Row: {
          active: boolean
          company: string | null
          created_at: string
          daily_preview_limit: number
          email: string
          id: string
          notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          company?: string | null
          created_at?: string
          daily_preview_limit?: number
          email: string
          id?: string
          notes?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          company?: string | null
          created_at?: string
          daily_preview_limit?: number
          email?: string
          id?: string
          notes?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      outreach_categories: {
        Row: {
          active: boolean
          daily_share: number
          kind: string
          name: string
          offer: string
          slug: string
          sort: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          daily_share?: number
          kind?: string
          name: string
          offer?: string
          slug: string
          sort?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          daily_share?: number
          kind?: string
          name?: string
          offer?: string
          slug?: string
          sort?: number
          updated_at?: string
        }
        Relationships: []
      }
      outreach_contacts: {
        Row: {
          batch_id: string | null
          body: string | null
          category_slug: string
          city: string | null
          contact_name: string | null
          created_at: string
          drafted_at: string | null
          email: string
          followers: number | null
          followup_body: string | null
          followup_error: string | null
          followup_message_id: string | null
          followup_scheduled_for: string | null
          followup_sent_at: string | null
          followup_status: string | null
          followup_subject: string | null
          gmail_message_id: string | null
          gmail_thread_id: string | null
          id: string
          instagram: string | null
          last_error: string | null
          org_name: string | null
          outcome: string | null
          personal_detail: string | null
          replied_at: string | null
          reply_snippet: string | null
          scheduled_for: string | null
          sent_at: string | null
          source: string
          source_url: string | null
          state: string | null
          status: string
          subject: string | null
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          batch_id?: string | null
          body?: string | null
          category_slug: string
          city?: string | null
          contact_name?: string | null
          created_at?: string
          drafted_at?: string | null
          email: string
          followers?: number | null
          followup_body?: string | null
          followup_error?: string | null
          followup_message_id?: string | null
          followup_scheduled_for?: string | null
          followup_sent_at?: string | null
          followup_status?: string | null
          followup_subject?: string | null
          gmail_message_id?: string | null
          gmail_thread_id?: string | null
          id?: string
          instagram?: string | null
          last_error?: string | null
          org_name?: string | null
          outcome?: string | null
          personal_detail?: string | null
          replied_at?: string | null
          reply_snippet?: string | null
          scheduled_for?: string | null
          sent_at?: string | null
          source?: string
          source_url?: string | null
          state?: string | null
          status?: string
          subject?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          batch_id?: string | null
          body?: string | null
          category_slug?: string
          city?: string | null
          contact_name?: string | null
          created_at?: string
          drafted_at?: string | null
          email?: string
          followers?: number | null
          followup_body?: string | null
          followup_error?: string | null
          followup_message_id?: string | null
          followup_scheduled_for?: string | null
          followup_sent_at?: string | null
          followup_status?: string | null
          followup_subject?: string | null
          gmail_message_id?: string | null
          gmail_thread_id?: string | null
          id?: string
          instagram?: string | null
          last_error?: string | null
          org_name?: string | null
          outcome?: string | null
          personal_detail?: string | null
          replied_at?: string | null
          reply_snippet?: string | null
          scheduled_for?: string | null
          sent_at?: string | null
          source?: string
          source_url?: string | null
          state?: string | null
          status?: string
          subject?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "outreach_contacts_category_slug_fkey"
            columns: ["category_slug"]
            isOneToOne: false
            referencedRelation: "outreach_categories"
            referencedColumns: ["slug"]
          },
        ]
      }
      outreach_settings: {
        Row: {
          daily_total: number
          id: number
          last_sync_at: string | null
          pause_reason: string | null
          paused: boolean
          updated_at: string
          wave_size: number
        }
        ComputedFields: never
        Insert: {
          daily_total?: number
          id?: number
          last_sync_at?: string | null
          pause_reason?: string | null
          paused?: boolean
          updated_at?: string
          wave_size?: number
        }
        Update: {
          daily_total?: number
          id?: number
          last_sync_at?: string | null
          pause_reason?: string | null
          paused?: boolean
          updated_at?: string
          wave_size?: number
        }
        Relationships: []
      }
      partner_order_events: {
        Row: {
          created_at: string
          details: NonNullable<Json>
          event: string
          group_id: string | null
          id: string
          message: string | null
          occurred_at: string
          originals_order_id: string | null
          partner_order_id: string | null
          source: string
          stage: string
          status: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: NonNullable<Json>
          event: string
          group_id?: string | null
          id?: string
          message?: string | null
          occurred_at?: string
          originals_order_id?: string | null
          partner_order_id?: string | null
          source?: string
          stage: string
          status?: string | null
        }
        Update: {
          created_at?: string
          details?: NonNullable<Json>
          event?: string
          group_id?: string | null
          id?: string
          message?: string | null
          occurred_at?: string
          originals_order_id?: string | null
          partner_order_id?: string | null
          source?: string
          stage?: string
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "partner_order_events_originals_order_id_fkey"
            columns: ["originals_order_id"]
            isOneToOne: false
            referencedRelation: "originals_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      payout_requests: {
        Row: {
          amount: number
          bank_account_holder_name: string
          bank_account_number: string
          bank_country: string | null
          bank_iban: string | null
          bank_ifsc_code: string | null
          bank_routing_number: string | null
          bank_swift_code: string | null
          created_at: string
          designer_id: string
          id: string
          payout_currency: string | null
          processed_at: string | null
          processed_by: string | null
          rejection_reason: string | null
          requested_at: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          bank_account_holder_name: string
          bank_account_number: string
          bank_country?: string | null
          bank_iban?: string | null
          bank_ifsc_code?: string | null
          bank_routing_number?: string | null
          bank_swift_code?: string | null
          created_at?: string
          designer_id: string
          id?: string
          payout_currency?: string | null
          processed_at?: string | null
          processed_by?: string | null
          rejection_reason?: string | null
          requested_at?: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          bank_account_holder_name?: string
          bank_account_number?: string
          bank_country?: string | null
          bank_iban?: string | null
          bank_ifsc_code?: string | null
          bank_routing_number?: string | null
          bank_swift_code?: string | null
          created_at?: string
          designer_id?: string
          id?: string
          payout_currency?: string | null
          processed_at?: string | null
          processed_by?: string | null
          rejection_reason?: string | null
          requested_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payout_requests_designer_id_fkey"
            columns: ["designer_id"]
            isOneToOne: false
            referencedRelation: "designer_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pricing_config: {
        Row: {
          config_key: string
          config_value: NonNullable<Json>
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          config_key: string
          config_value: NonNullable<Json>
          id?: string
          updated_at?: string
        }
        Update: {
          config_key?: string
          config_value?: NonNullable<Json>
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      print_validation_events: {
        Row: {
          blockers: NonNullable<Json>
          created_at: string
          engineering: Json | null
          error: string | null
          id: string
          metrics: NonNullable<Json>
          model_task_id: string | null
          model_url: string | null
          passed: boolean
          preview_id: string | null
          print_file_url: string | null
          product_id: string | null
          repair_summary: Json | null
          repaired: boolean
          score: number | null
          size_key: string | null
          sku_slug: string | null
          stage: string
          warnings: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          blockers?: NonNullable<Json>
          created_at?: string
          engineering?: Json | null
          error?: string | null
          id?: string
          metrics?: NonNullable<Json>
          model_task_id?: string | null
          model_url?: string | null
          passed?: boolean
          preview_id?: string | null
          print_file_url?: string | null
          product_id?: string | null
          repair_summary?: Json | null
          repaired?: boolean
          score?: number | null
          size_key?: string | null
          sku_slug?: string | null
          stage: string
          warnings?: NonNullable<Json>
        }
        Update: {
          blockers?: NonNullable<Json>
          created_at?: string
          engineering?: Json | null
          error?: string | null
          id?: string
          metrics?: NonNullable<Json>
          model_task_id?: string | null
          model_url?: string | null
          passed?: boolean
          preview_id?: string | null
          print_file_url?: string | null
          product_id?: string | null
          repair_summary?: Json | null
          repaired?: boolean
          score?: number | null
          size_key?: string | null
          sku_slug?: string | null
          stage?: string
          warnings?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "print_validation_events_preview_id_fkey"
            columns: ["preview_id"]
            isOneToOne: false
            referencedRelation: "originals_previews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "print_validation_events_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "designer_products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_finish_images: {
        Row: {
          created_at: string
          finish_name: string
          id: string
          image_url: string
          product_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          finish_name: string
          id?: string
          image_url: string
          product_id: string
        }
        Update: {
          created_at?: string
          finish_name?: string
          id?: string
          image_url?: string
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_finish_images_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "designer_products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_pricing_history: {
        Row: {
          changed_at: string
          changed_by: string | null
          id: string
          new_price: number
          old_price: number
          product_id: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          id?: string
          new_price: number
          old_price: number
          product_id: string
          reason: string
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          id?: string
          new_price?: number
          old_price?: number
          product_id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_pricing_history_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "designer_products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_recommendations: {
        Row: {
          generated_at: string
          model: string | null
          product_id: string
          recommended_ids: string[]
          source: string
        }
        ComputedFields: never
        Insert: {
          generated_at?: string
          model?: string | null
          product_id: string
          recommended_ids?: string[]
          source: string
        }
        Update: {
          generated_at?: string
          model?: string | null
          product_id?: string
          recommended_ids?: string[]
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_recommendations_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "designer_products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_sales: {
        Row: {
          base_price: number
          commission_amount: number
          commission_rate: number
          designer_earnings: number
          designer_id: string
          designer_markup: number
          id: string
          product_id: string
          sale_date: string
          sale_price: number
        }
        ComputedFields: never
        Insert: {
          base_price: number
          commission_amount: number
          commission_rate: number
          designer_earnings: number
          designer_id: string
          designer_markup: number
          id?: string
          product_id: string
          sale_date?: string
          sale_price: number
        }
        Update: {
          base_price?: number
          commission_amount?: number
          commission_rate?: number
          designer_earnings?: number
          designer_id?: string
          designer_markup?: number
          id?: string
          product_id?: string
          sale_date?: string
          sale_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_sales_designer_id_fkey"
            columns: ["designer_id"]
            isOneToOne: false
            referencedRelation: "designer_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_sales_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "designer_products"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_commissions: {
        Row: {
          basis_usd: number
          code: string
          created_at: string
          earned_usd: number
          eligible_at: string | null
          id: string
          order_id: string
          partner_id: string
          rate: number
          state: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          basis_usd: number
          code: string
          created_at?: string
          earned_usd: number
          eligible_at?: string | null
          id?: string
          order_id: string
          partner_id: string
          rate: number
          state?: string
          updated_at?: string
        }
        Update: {
          basis_usd?: number
          code?: string
          created_at?: string
          earned_usd?: number
          eligible_at?: string | null
          id?: string
          order_id?: string
          partner_id?: string
          rate?: number
          state?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_commissions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "originals_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_commissions_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "referral_partners"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_partner_codes: {
        Row: {
          created_at: string
          id: string
          partner_id: string
          promo_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          partner_id: string
          promo_id: string
        }
        Update: {
          created_at?: string
          id?: string
          partner_id?: string
          promo_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_partner_codes_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "referral_partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_partner_codes_promo_id_fkey"
            columns: ["promo_id"]
            isOneToOne: true
            referencedRelation: "originals_promo_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_partner_gifts: {
        Row: {
          created_at: string
          id: string
          order_id: string
          partner_id: string
          sent_model_url: string | null
          sent_preview_url: string | null
          shared_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          order_id: string
          partner_id: string
          sent_model_url?: string | null
          sent_preview_url?: string | null
          shared_at?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          order_id?: string
          partner_id?: string
          sent_model_url?: string | null
          sent_preview_url?: string | null
          shared_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "referral_partner_gifts_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "originals_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_partner_gifts_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "referral_partners"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_partner_payments: {
        Row: {
          amount_usd: number
          id: string
          paid_at: string
          partner_id: string
          period_month: string
          recorded_by: string
          reference: string
        }
        ComputedFields: never
        Insert: {
          amount_usd: number
          id?: string
          paid_at?: string
          partner_id: string
          period_month: string
          recorded_by: string
          reference: string
        }
        Update: {
          amount_usd?: number
          id?: string
          paid_at?: string
          partner_id?: string
          period_month?: string
          recorded_by?: string
          reference?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_partner_payments_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "referral_partners"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_partners: {
        Row: {
          created_at: string
          email: string
          id: string
          kind: string
          name: string
          notes: string
          organization: string
          pet_name: string
          shipping_address: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          kind?: string
          name: string
          notes?: string
          organization?: string
          pet_name?: string
          shipping_address?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          kind?: string
          name?: string
          notes?: string
          organization?: string
          pet_name?: string
          shipping_address?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      referrals: {
        Row: {
          activated_at: string | null
          created_at: string
          credits_awarded: number
          id: string
          referred_user_id: string
          referrer_designer_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          created_at?: string
          credits_awarded?: number
          id?: string
          referred_user_id: string
          referrer_designer_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          activated_at?: string | null
          created_at?: string
          credits_awarded?: number
          id?: string
          referred_user_id?: string
          referrer_designer_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      slant3d_fulfillments: {
        Row: {
          created_at: string
          designer_id: string | null
          error: string | null
          id: string
          last_synced_at: string | null
          order_id: string | null
          order_item_id: string | null
          order_number: string | null
          product_id: string | null
          quantity: number
          quoted_price_usd: number | null
          request_payload: Json | null
          response_payload: Json | null
          slant_order_id: string | null
          status: string
          tracking_numbers: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          designer_id?: string | null
          error?: string | null
          id?: string
          last_synced_at?: string | null
          order_id?: string | null
          order_item_id?: string | null
          order_number?: string | null
          product_id?: string | null
          quantity?: number
          quoted_price_usd?: number | null
          request_payload?: Json | null
          response_payload?: Json | null
          slant_order_id?: string | null
          status?: string
          tracking_numbers?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          designer_id?: string | null
          error?: string | null
          id?: string
          last_synced_at?: string | null
          order_id?: string | null
          order_item_id?: string | null
          order_number?: string | null
          product_id?: string | null
          quantity?: number
          quoted_price_usd?: number | null
          request_payload?: Json | null
          response_payload?: Json | null
          slant_order_id?: string | null
          status?: string
          tracking_numbers?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "slant3d_fulfillments_designer_id_fkey"
            columns: ["designer_id"]
            isOneToOne: false
            referencedRelation: "designer_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slant3d_fulfillments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slant3d_fulfillments_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slant3d_fulfillments_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "designer_products"
            referencedColumns: ["id"]
          },
        ]
      }
      social_scheduled_posts: {
        Row: {
          attempts: number
          caption: string
          created_at: string
          day_index: number
          engineering: Json | null
          engineering_status: string
          fb_attempts: number
          fb_caption: string | null
          fb_error: string | null
          fb_post_id: string | null
          fb_scheduled_at: string | null
          fb_status: string
          id: string
          ig_media_id: string | null
          image_prompt: string
          image_url: string | null
          is_render: boolean
          last_error: string | null
          media_urls: Json | null
          published_at: string | null
          scheduled_at: string
          slot_type: string
          status: string
          theme: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          caption: string
          created_at?: string
          day_index?: number
          engineering?: Json | null
          engineering_status?: string
          fb_attempts?: number
          fb_caption?: string | null
          fb_error?: string | null
          fb_post_id?: string | null
          fb_scheduled_at?: string | null
          fb_status?: string
          id?: string
          ig_media_id?: string | null
          image_prompt: string
          image_url?: string | null
          is_render?: boolean
          last_error?: string | null
          media_urls?: Json | null
          published_at?: string | null
          scheduled_at: string
          slot_type?: string
          status?: string
          theme?: string | null
          updated_at?: string
        }
        Update: {
          attempts?: number
          caption?: string
          created_at?: string
          day_index?: number
          engineering?: Json | null
          engineering_status?: string
          fb_attempts?: number
          fb_caption?: string | null
          fb_error?: string | null
          fb_post_id?: string | null
          fb_scheduled_at?: string | null
          fb_status?: string
          id?: string
          ig_media_id?: string | null
          image_prompt?: string
          image_url?: string | null
          is_render?: boolean
          last_error?: string | null
          media_urls?: Json | null
          published_at?: string | null
          scheduled_at?: string
          slot_type?: string
          status?: string
          theme?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      social_scheduler_state: {
        Row: {
          id: string
          last_error: string | null
          last_run_at: string | null
          lease_until: string | null
          pause_reason: string | null
          paused: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          last_error?: string | null
          last_run_at?: string | null
          lease_until?: string | null
          pause_reason?: string | null
          paused?: boolean
          updated_at?: string
        }
        Update: {
          id?: string
          last_error?: string | null
          last_run_at?: string | null
          lease_until?: string | null
          pause_reason?: string | null
          paused?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      subscription_transactions: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          razorpay_order_id: string | null
          razorpay_payment_id: string | null
          razorpay_signature: string | null
          status: string
          subscription_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          id?: string
          razorpay_order_id?: string | null
          razorpay_payment_id?: string | null
          razorpay_signature?: string | null
          status: string
          subscription_id?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          razorpay_order_id?: string | null
          razorpay_payment_id?: string | null
          razorpay_signature?: string | null
          status?: string
          subscription_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_transactions_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          billing_cycle: string | null
          cancel_at_period_end: boolean
          created_at: string
          credits_refilled_at: string | null
          current_period_end: string
          current_period_start: string
          environment: string
          id: string
          listings_limit: number | null
          listings_used: number | null
          monthly_credits: number
          plan_type: string
          price_id: string | null
          razorpay_subscription_id: string | null
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          three_d_models_limit: number | null
          three_d_models_used: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          billing_cycle?: string | null
          cancel_at_period_end?: boolean
          created_at?: string
          credits_refilled_at?: string | null
          current_period_end: string
          current_period_start: string
          environment?: string
          id?: string
          listings_limit?: number | null
          listings_used?: number | null
          monthly_credits?: number
          plan_type: string
          price_id?: string | null
          razorpay_subscription_id?: string | null
          status: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          three_d_models_limit?: number | null
          three_d_models_used?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          billing_cycle?: string | null
          cancel_at_period_end?: boolean
          created_at?: string
          credits_refilled_at?: string | null
          current_period_end?: string
          current_period_start?: string
          environment?: string
          id?: string
          listings_limit?: number | null
          listings_used?: number | null
          monthly_credits?: number
          plan_type?: string
          price_id?: string | null
          razorpay_subscription_id?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          three_d_models_limit?: number | null
          three_d_models_used?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      usage_analytics: {
        Row: {
          action_type: string
          created_at: string
          id: string
          metadata: Json | null
          product_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action_type: string
          created_at?: string
          id?: string
          metadata?: Json | null
          product_id?: string | null
          user_id?: string | null
        }
        Update: {
          action_type?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          product_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "usage_analytics_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "designer_products"
            referencedColumns: ["id"]
          },
        ]
      }
      user_connector_tokens: {
        Row: {
          created_at: string
          id: string
          meta_defaults: Json | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          meta_defaults?: Json | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          meta_defaults?: Json | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_credits: {
        Row: {
          balance: number
          created_at: string
          free_credits_reset_at: string
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          created_at?: string
          free_credits_reset_at?: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          created_at?: string
          free_credits_reset_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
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
      [_ in never]: never
    }
    Functions: {
      admin_add_referral_code: {
        Args: { p_code: string; p_partner_id: string }
        Returns: undefined
      }
      admin_delete_originals_preview: {
        Args: { p_preview_id: string }
        Returns: undefined
      }
      admin_get_all_products: {
        Args: Record<PropertyKey, never>
        Returns: {
          base_price: number
          category: string
          created_at: string
          description: string
          designer_email: string
          designer_id: string
          designer_name: string
          designer_phone: string
          designer_price: number
          id: string
          image_url: string
          name: string
          status: string
        }[]
      }
      admin_get_designer_contacts: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          email: string
          id: string
          name: string
          phone_number: string
          profile_picture_url: string
          status: string
          user_id: string
        }[]
      }
      admin_link_referral_gift: {
        Args: { p_order_id: string; p_partner_id: string }
        Returns: undefined
      }
      admin_list_brand_reviews: {
        Args: { _status?: string }
        Returns: {
          author_email: string
          author_location: string
          author_name: string
          body: string
          created_at: string
          id: string
          photo_url: string
          rating: number
          status: string
          title: string
          verified_purchase: boolean
          video_url: string
        }[]
      }
      admin_record_referral_payment: {
        Args: {
          p_amount: number
          p_month: string
          p_partner_id: string
          p_reference: string
        }
        Returns: string
      }
      admin_record_referral_shared: {
        Args: { p_gift_id: string }
        Returns: undefined
      }
      admin_save_referral_partner: {
        Args: {
          p_address: Json
          p_email: string
          p_id: string
          p_kind: string
          p_name: string
          p_notes: string
          p_organization: string
          p_pet_name: string
        }
        Returns: string
      }
      admin_set_referral_code_active: {
        Args: { p_active: boolean; p_promo_id: string }
        Returns: undefined
      }
      claim_outreach_due: {
        Args: { p_limit: number }
        Returns: {
          batch_id: string | null
          body: string | null
          category_slug: string
          city: string | null
          contact_name: string | null
          created_at: string
          drafted_at: string | null
          email: string
          followers: number | null
          followup_body: string | null
          followup_error: string | null
          followup_message_id: string | null
          followup_scheduled_for: string | null
          followup_sent_at: string | null
          followup_status: string | null
          followup_subject: string | null
          gmail_message_id: string | null
          gmail_thread_id: string | null
          id: string
          instagram: string | null
          last_error: string | null
          org_name: string | null
          outcome: string | null
          personal_detail: string | null
          replied_at: string | null
          reply_snippet: string | null
          scheduled_for: string | null
          sent_at: string | null
          source: string
          source_url: string | null
          state: string | null
          status: string
          subject: string | null
          updated_at: string
          website: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "outreach_contacts"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_outreach_followups_due: {
        Args: { p_limit: number }
        Returns: {
          batch_id: string | null
          body: string | null
          category_slug: string
          city: string | null
          contact_name: string | null
          created_at: string
          drafted_at: string | null
          email: string
          followers: number | null
          followup_body: string | null
          followup_error: string | null
          followup_message_id: string | null
          followup_scheduled_for: string | null
          followup_sent_at: string | null
          followup_status: string | null
          followup_subject: string | null
          gmail_message_id: string | null
          gmail_thread_id: string | null
          id: string
          instagram: string | null
          last_error: string | null
          org_name: string | null
          outcome: string | null
          personal_detail: string | null
          replied_at: string | null
          reply_snippet: string | null
          scheduled_for: string | null
          sent_at: string | null
          source: string
          source_url: string | null
          state: string | null
          status: string
          subject: string | null
          updated_at: string
          website: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "outreach_contacts"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_social_scheduler_lease: {
        Args: { p_lease_seconds?: number }
        Returns: boolean
      }
      cleanup_old_design_sessions: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      create_sales_milestone_post: {
        Args: {
          p_designer_id: string
          p_milestone: number
          p_product_name?: string
        }
        Returns: undefined
      }
      generate_invoice_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      generate_slug: { Args: { input_text: string }; Returns: string }
      get_designer_follower_count: {
        Args: { p_designer_id: string }
        Returns: number
      }
      get_designer_sales_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          designer_id: string
          sales_count: number
        }[]
      }
      get_flywheel_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          orders: number
          signals: number
        }[]
      }
      get_my_designer_profile: {
        Args: Record<PropertyKey, never>
        Returns: {
          cover_image_url: string | null
          created_at: string
          design_background: string | null
          email: string
          furniture_interests: string | null
          id: string
          is_house: boolean
          name: string
          phone_number: string | null
          plan_tier: string
          portfolio_url: string | null
          profile_picture_url: string | null
          slug: string | null
          status: string
          terms_accepted: boolean
          terms_accepted_at: string | null
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "designer_profiles"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_public_designer_profile: {
        Args: { profile_id: string }
        Returns: {
          cover_image_url: string
          created_at: string
          design_background: string
          furniture_interests: string
          id: string
          name: string
          portfolio_url: string
          profile_picture_url: string
          status: string
        }[]
      }
      has_active_subscription: {
        Args: { check_env?: string; user_uuid: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      redeem_originals_promo: { Args: { _code: string }; Returns: undefined }
      reduce_stale_product_prices: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      reset_monthly_credits: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      reset_monthly_subscription_usage: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      sync_referral_commission: {
        Args: { p_order_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "designer" | "customer"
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
      app_role: ["admin", "designer", "customer"],
    },
  },
} as const

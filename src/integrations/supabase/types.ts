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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      game_registrations: {
        Row: {
          avatar_url: string | null
          country: Database["public"]["Enums"]["country_code"] | null
          created_at: string
          email: string
          engagement_text: string
          full_name: string
          id: string
          intention_text: string
          is_completed: boolean | null
          project_category: string | null
          registration_step: number | null
          role: Database["public"]["Enums"]["game_role"]
          tutor_mission_accepted: boolean | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          avatar_url?: string | null
          country?: Database["public"]["Enums"]["country_code"] | null
          created_at?: string
          email: string
          engagement_text: string
          full_name: string
          id?: string
          intention_text: string
          is_completed?: boolean | null
          project_category?: string | null
          registration_step?: number | null
          role: Database["public"]["Enums"]["game_role"]
          tutor_mission_accepted?: boolean | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          avatar_url?: string | null
          country?: Database["public"]["Enums"]["country_code"] | null
          created_at?: string
          email?: string
          engagement_text?: string
          full_name?: string
          id?: string
          intention_text?: string
          is_completed?: boolean | null
          project_category?: string | null
          registration_step?: number | null
          role?: Database["public"]["Enums"]["game_role"]
          tutor_mission_accepted?: boolean | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      registrations: {
        Row: {
          contribution_types: string[] | null
          country: string | null
          created_at: string
          email: string
          id: string
          interest_areas: string[] | null
          message: string | null
          name: string
          role: string
        }
        Insert: {
          contribution_types?: string[] | null
          country?: string | null
          created_at?: string
          email: string
          id?: string
          interest_areas?: string[] | null
          message?: string | null
          name: string
          role: string
        }
        Update: {
          contribution_types?: string[] | null
          country?: string | null
          created_at?: string
          email?: string
          id?: string
          interest_areas?: string[] | null
          message?: string | null
          name?: string
          role?: string
        }
        Relationships: []
      }
      users: {
        Row: {
          id: string
          role: string
          name: string
          email: string
          phone_number: string | null
          is_verified: boolean
          created_at: string
          updated_at: string
        }
        Insert: any
        Update: any
        Relationships: []
      }
      profiles: {
        Row: {
          id: string
          username: string | null
          reputation_score: number
          total_ratings: number
          is_verified: boolean
          ishtar_profile: Json
          isis_profile: Json
          hathor_profile: Json
          created_at: string
          updated_at: string
        }
        Insert: any
        Update: any
        Relationships: []
      }
      wallets: {
        Row: {
          id: string
          balance: number
          escrow_balance: number
          created_at: string
          updated_at: string
        }
        Insert: any
        Update: any
        Relationships: []
      }
      yonits_transactions: {
        Row: {
          id: string
          user_id: string
          amount: number
          type: "welcome_bonus" | "bid_escrow" | "bid_refund" | "call_fee" | "direct_request" | "iap_purchase"
          reference_id: string | null
          created_at: string
        }
        Insert: any
        Update: any
        Relationships: []
      }
      meetings: {
        Row: {
          id: string
          offer_id: string
          intention_id: string
          initiator_id: string
          participant_id: string
          status: "pending" | "active" | "completed" | "cancelled" | "sos_alert"
          payment_status: "locked" | "releasable" | "released" | "frozen"
          qr_secret: string
          started_at: string | null
          ended_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: any
        Update: any
        Relationships: []
      }
      ratings: {
        Row: {
          id: string
          meeting_id: string
          reviewer_id: string
          reviewee_id: string
          score: number
          comment: string | null
          created_at: string
        }
        Insert: any
        Update: any
        Relationships: []
      }
      intentions: {
        Row: {
          id: string
          author_id: string
          text: string
          category: string
          location: string | null
          is_anonymous: boolean
          is_story: boolean
          status: string
          views_count: number
          created_at: string
          expires_at: string
          selection_expires_at: string
          selection_round: number
        }
        Insert: any
        Update: any
        Relationships: []
      }
      intention_watchers: {
        Row: {
          user_id: string
          intention_id: string
          created_at: string
        }
        Insert: any
        Update: any
        Relationships: []
      }
      conversations: {
        Row: {
          id: string
          intention_id: string
          user_1: string
          user_2: string
          status: string
          first_message_sent: boolean
          created_at: string
        }
        Insert: any
        Update: any
        Relationships: [
          {
            foreignKeyName: "conversations_intention_id_fkey"
            columns: ["intention_id"]
            isOneToOne: false
            referencedRelation: "intentions"
            referencedColumns: ["id"]
          }
        ]
      }
      messages: {
        Row: {
          id: string
          conversation_id: string
          sender_id: string
          message: string | null
          media_url: string | null
          created_at: string
        }
        Insert: any
        Update: any
        Relationships: []
      }
      notifications: {
        Row: {
          id: string
          user_id: string
          event_type: string
          title: string | null
          body: string | null
          entity_id: string | null
          is_read: boolean
          created_at: string
        }
        Insert: any
        Update: any
        Relationships: []
      }
      offers: {
        Row: {
          id: string
          intention_id: string
          responder_id: string
          message: string | null
          status: Database["public"]["Enums"]["offer_status"]
          created_at: string
        }
        Insert: any
        Update: any
        Relationships: []
      }
      bids: {
        Row: {
          id: string
          offer_id: string
          user_id: string
          bid_amount: number
          created_at: string
          round: number
        }
        Insert: any
        Update: any
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_ranked_offers: {
        Args: {
          p_intention_id: string
        }
        Returns: {
          id: string
          intention_id: string
          responder_id: string
          message: string | null
          status: Database["public"]["Enums"]["offer_status"]
          created_at: string
          highest_bid: number
          bid_count: number
          reputation_score: number | null
          total_ratings: number
        }[]
      }
      get_watchers_count: {
        Args: {
          p_intention_id: string
        }
        Returns: number
      }
      select_offer: {
        Args: {
          p_offer_id: string
          p_intention_id: string
        }
        Returns: undefined
      }
      reopen_market: {
        Args: {
          p_intention_id: string
        }
        Returns: undefined
      }
      release_escrow: {
        Args: {
          p_meeting_id: string
        }
        Returns: undefined
      }
      start_meeting: {
        Args: {
          p_meeting_id: string
          p_qr_secret: string
        }
        Returns: Json
      }
      trigger_sos: {
        Args: {
          p_meeting_id: string
        }
        Returns: undefined
      }
      complete_meeting: {
        Args: {
          p_meeting_id: string
        }
        Returns: undefined
      }
      get_user_conversations: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          intention_id: string
          intention_text: string
          partner_id: string
          partner_name: string | null
          first_message_sent: boolean
          last_message: string | null
          last_message_time: string | null
          status: string
        }[]
      }
      submit_offer_with_bid: {
        Args: {
          p_intention_id: string
          p_bid_amount: number
          p_message: string
        }
        Returns: Json
      }
      increase_bid_amount: {
        Args: {
          p_offer_id: string
          p_new_bid_amount: number
        }
        Returns: Json
      }
    }

    Enums: {
      country_code:
        | "france"
        | "spain"
        | "italy"
        | "germany"
        | "portugal"
        | "morocco"
        | "senegal"
        | "ivory_coast"
        | "burkina_faso"
        | "mali"
        | "algeria"
        | "tunisia"
        | "madagascar"
        | "mauritius"
        | "canada"
        | "belgium"
      game_role:
        | "yony_flowers_tutor"
        | "yony_flowers_project"
        | "yony_brands"
        | "yony_lights"
        | "yony_places"
        | "yony_angels"
        | "yony_magics"
        | "yony_stars"
        | "yony_guards"
      intention_category: "Ishtar" | "Isis" | "Hathor"
      intention_status: "Phase1_Market" | "Phase2_Selection" | "Closed" | "Completed"
      offer_status: "Submitted" | "Shortlisted" | "Selected" | "Rejected" | "Withdrawn" | "Expired"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      country_code: [
        "france",
        "spain",
        "italy",
        "germany",
        "portugal",
        "morocco",
        "senegal",
        "ivory_coast",
        "burkina_faso",
        "mali",
        "algeria",
        "tunisia",
        "madagascar",
        "mauritius",
        "canada",
        "belgium",
      ],
      game_role: [
        "yony_flowers_tutor",
        "yony_flowers_project",
        "yony_brands",
        "yony_lights",
        "yony_places",
        "yony_angels",
        "yony_magics",
        "yony_stars",
        "yony_guards",
      ],
    },
  },
} as const

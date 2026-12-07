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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      deposits: {
        Row: {
          amount: number
          created_at: string
          deposit_id: string
          refunded_at: string | null
          request_id: string
          service_fee: number
          status: Database["public"]["Enums"]["deposit_status"]
          stripe_payment_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          deposit_id?: string
          refunded_at?: string | null
          request_id: string
          service_fee?: number
          status?: Database["public"]["Enums"]["deposit_status"]
          stripe_payment_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          deposit_id?: string
          refunded_at?: string | null
          request_id?: string
          service_fee?: number
          status?: Database["public"]["Enums"]["deposit_status"]
          stripe_payment_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deposits_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "seat_requests"
            referencedColumns: ["request_id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          category: Database["public"]["Enums"]["expense_category"]
          created_at: string
          description: string | null
          expense_id: string
          plan_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category: Database["public"]["Enums"]["expense_category"]
          created_at?: string
          description?: string | null
          expense_id?: string
          plan_id: string
          user_id: string
        }
        Update: {
          amount?: number
          category?: Database["public"]["Enums"]["expense_category"]
          created_at?: string
          description?: string | null
          expense_id?: string
          plan_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["plan_id"]
          },
          {
            foreignKeyName: "expenses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      interests: {
        Row: {
          interest_id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          interest_id?: string
          name: string
        }
        Update: {
          interest_id?: string
          name?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          body: string
          created_at: string
          message_id: string
          plan_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          message_id?: string
          plan_id: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          message_id?: string
          plan_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["plan_id"]
          },
          {
            foreignKeyName: "messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      plans: {
        Row: {
          accommodation_link: string | null
          capacity: number
          car_type: Database["public"]["Enums"]["car_type"]
          cost_per_person: number
          created_at: string
          date: string
          departure_time: string
          description: string | null
          destination: string
          estimated_return: string | null
          language_exchange: string | null
          meeting_point: string
          plan_id: string
          plan_type: Database["public"]["Enums"]["plan_type"]
          removal_reason: string | null
          status: Database["public"]["Enums"]["plan_status"]
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accommodation_link?: string | null
          capacity: number
          car_type: Database["public"]["Enums"]["car_type"]
          cost_per_person: number
          created_at?: string
          date: string
          departure_time: string
          description?: string | null
          destination: string
          estimated_return?: string | null
          language_exchange?: string | null
          meeting_point: string
          plan_id?: string
          plan_type: Database["public"]["Enums"]["plan_type"]
          removal_reason?: string | null
          status?: Database["public"]["Enums"]["plan_status"]
          title: string
          user_id: string
        }
        Update: {
          accommodation_link?: string | null
          capacity?: number
          car_type?: Database["public"]["Enums"]["car_type"]
          cost_per_person?: number
          created_at?: string
          date?: string
          departure_time?: string
          description?: string | null
          destination?: string
          estimated_return?: string | null
          language_exchange?: string | null
          meeting_point?: string
          plan_id?: string
          plan_type?: Database["public"]["Enums"]["plan_type"]
          removal_reason?: string | null
          status?: Database["public"]["Enums"]["plan_status"]
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "plans_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      profiles: {
        Row: {
          car_status: Database["public"]["Enums"]["car_status"] | null
          created_at: string
          email: string
          is_verified: boolean
          name: string
          photo_url: string | null
          student_type: Database["public"]["Enums"]["student_type"] | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          car_status?: Database["public"]["Enums"]["car_status"] | null
          created_at?: string
          email: string
          is_verified?: boolean
          name?: string
          photo_url?: string | null
          student_type?: Database["public"]["Enums"]["student_type"] | null
          user_id: string
        }
        Update: {
          car_status?: Database["public"]["Enums"]["car_status"] | null
          created_at?: string
          email?: string
          is_verified?: boolean
          name?: string
          photo_url?: string | null
          student_type?: Database["public"]["Enums"]["student_type"] | null
          user_id?: string
        }
        Relationships: []
      }
      saved_plans: {
        Row: {
          created_at: string
          plan_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          plan_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          plan_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_plans_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["plan_id"]
          },
          {
            foreignKeyName: "saved_plans_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      seat_requests: {
        Row: {
          created_at: string
          plan_id: string
          promoted_from_waitlist: boolean
          request_id: string
          status: Database["public"]["Enums"]["seat_request_status"]
          user_id: string
          waitlist_position: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          plan_id: string
          promoted_from_waitlist?: boolean
          request_id?: string
          status?: Database["public"]["Enums"]["seat_request_status"]
          user_id: string
          waitlist_position?: number | null
        }
        Update: {
          created_at?: string
          plan_id?: string
          promoted_from_waitlist?: boolean
          request_id?: string
          status?: Database["public"]["Enums"]["seat_request_status"]
          user_id?: string
          waitlist_position?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "seat_requests_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["plan_id"]
          },
          {
            foreignKeyName: "seat_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_interests: {
        Row: {
          interest_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          interest_id: string
          user_id: string
        }
        Update: {
          interest_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_interests_interest_id_fkey"
            columns: ["interest_id"]
            isOneToOne: false
            referencedRelation: "interests"
            referencedColumns: ["interest_id"]
          },
          {
            foreignKeyName: "user_interests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_languages: {
        Row: {
          language: string
          level: Database["public"]["Enums"]["language_level"]
          type: Database["public"]["Enums"]["language_type"]
          user_id: string
          user_language_id: string
        }
        ComputedFields: never
        Insert: {
          language: string
          level: Database["public"]["Enums"]["language_level"]
          type: Database["public"]["Enums"]["language_type"]
          user_id: string
          user_language_id?: string
        }
        Update: {
          language?: string
          level?: Database["public"]["Enums"]["language_level"]
          type?: Database["public"]["Enums"]["language_type"]
          user_id?: string
          user_language_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_languages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_roles: {
        Row: {
          role: Database["public"]["Enums"]["app_role"]
          role_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          role: Database["public"]["Enums"]["app_role"]
          role_id?: string
          user_id: string
        }
        Update: {
          role?: Database["public"]["Enums"]["app_role"]
          role_id?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_chat_member: {
        Args: { _plan_id: string; _user_id: string }
        Returns: boolean
      }
      is_expense_member: {
        Args: { _plan_id: string; _user_id: string }
        Returns: boolean
      }
      is_plan_organizer: {
        Args: { _plan_id: string; _user_id: string }
        Returns: boolean
      }
      is_verified: { Args: { _user_id: string }; Returns: boolean }
      manage_seat_request: {
        Args: { _action: string; _plan_id: string; _request_id?: string }
        Returns: string
      }
    }
    Enums: {
      app_role: "student" | "admin"
      car_status: "own_car" | "can_rent" | "no_car"
      car_type: "own_car" | "rental_car"
      deposit_status: "pending" | "succeeded" | "failed" | "refunded"
      expense_category:
        | "gas"
        | "tolls"
        | "parking"
        | "rental"
        | "accommodation"
        | "other"
      language_level: "beginner" | "intermediate" | "advanced" | "native"
      language_type: "speaks" | "wants_to_practice"
      plan_status: "open" | "full" | "cancelled" | "removed"
      plan_type: "errand" | "day_trip" | "overnight"
      seat_request_status:
        | "pending"
        | "accepted"
        | "declined"
        | "cancelled"
        | "waitlisted"
      student_type: "international" | "local"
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
      app_role: ["student", "admin"],
      car_status: ["own_car", "can_rent", "no_car"],
      car_type: ["own_car", "rental_car"],
      deposit_status: ["pending", "succeeded", "failed", "refunded"],
      expense_category: [
        "gas",
        "tolls",
        "parking",
        "rental",
        "accommodation",
        "other",
      ],
      language_level: ["beginner", "intermediate", "advanced", "native"],
      language_type: ["speaks", "wants_to_practice"],
      plan_status: ["open", "full", "cancelled", "removed"],
      plan_type: ["errand", "day_trip", "overnight"],
      seat_request_status: [
        "pending",
        "accepted",
        "declined",
        "cancelled",
        "waitlisted",
      ],
      student_type: ["international", "local"],
    },
  },
} as const

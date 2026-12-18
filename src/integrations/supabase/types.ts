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
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      carpets: {
        Row: {
          area: number
          code: string
          created_at: string
          finished_at: string | null
          id: string
          is_extra: boolean
          label: string
          length: number
          master_id: string | null
          mismatch_at: string | null
          mismatch_by: string | null
          mismatch_reason: string
          order_id: string
          price: number
          price_locked: boolean
          real_length: number
          real_width: number
          returned_at: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["carpet_status"]
          width: number
        }
        ComputedFields: never
        Insert: {
          area?: number
          code?: string
          created_at?: string
          finished_at?: string | null
          id?: string
          is_extra?: boolean
          label?: string
          length?: number
          master_id?: string | null
          mismatch_at?: string | null
          mismatch_by?: string | null
          mismatch_reason?: string
          order_id: string
          price?: number
          price_locked?: boolean
          real_length?: number
          real_width?: number
          returned_at?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["carpet_status"]
          width?: number
        }
        Update: {
          area?: number
          code?: string
          created_at?: string
          finished_at?: string | null
          id?: string
          is_extra?: boolean
          label?: string
          length?: number
          master_id?: string | null
          mismatch_at?: string | null
          mismatch_by?: string | null
          mismatch_reason?: string
          order_id?: string
          price?: number
          price_locked?: boolean
          real_length?: number
          real_width?: number
          returned_at?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["carpet_status"]
          width?: number
        }
        Relationships: [
          {
            foreignKeyName: "carpets_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      enterprises: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      order_services: {
        Row: {
          carpet_id: string | null
          created_at: string
          created_by: string | null
          id: string
          order_id: string
          price: number
          title: string
        }
        ComputedFields: never
        Insert: {
          carpet_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          order_id: string
          price?: number
          title?: string
        }
        Update: {
          carpet_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          order_id?: string
          price?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_services_carpet_id_fkey"
            columns: ["carpet_id"]
            isOneToOne: false
            referencedRelation: "carpets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_services_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          accepted_at: string | null
          address: string
          at_washer_at: string | null
          carpet_count: number
          client_name: string
          client_phone: string
          closed_at: string | null
          comment: string
          created_at: string
          created_by: string
          delivered_at: string | null
          driver_id: string | null
          enterprise_id: string | null
          id: string
          note: string
          order_no: number
          payment_method: string
          ready_at: string | null
          return_accepted_at: string | null
          scheduled_date: string
          self_pickup: boolean
          sizes: string
          status: Database["public"]["Enums"]["order_status"]
          tariff_id: string | null
          total_price: number
          updated_at: string
          washer_id: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          address?: string
          at_washer_at?: string | null
          carpet_count?: number
          client_name?: string
          client_phone?: string
          closed_at?: string | null
          comment?: string
          created_at?: string
          created_by: string
          delivered_at?: string | null
          driver_id?: string | null
          enterprise_id?: string | null
          id?: string
          note?: string
          order_no?: number
          payment_method?: string
          ready_at?: string | null
          return_accepted_at?: string | null
          scheduled_date?: string
          self_pickup?: boolean
          sizes?: string
          status?: Database["public"]["Enums"]["order_status"]
          tariff_id?: string | null
          total_price?: number
          updated_at?: string
          washer_id?: string | null
        }
        Update: {
          accepted_at?: string | null
          address?: string
          at_washer_at?: string | null
          carpet_count?: number
          client_name?: string
          client_phone?: string
          closed_at?: string | null
          comment?: string
          created_at?: string
          created_by?: string
          delivered_at?: string | null
          driver_id?: string | null
          enterprise_id?: string | null
          id?: string
          note?: string
          order_no?: number
          payment_method?: string
          ready_at?: string | null
          return_accepted_at?: string | null
          scheduled_date?: string
          self_pickup?: boolean
          sizes?: string
          status?: Database["public"]["Enums"]["order_status"]
          tariff_id?: string | null
          total_price?: number
          updated_at?: string
          washer_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_enterprise_id_fkey"
            columns: ["enterprise_id"]
            isOneToOne: false
            referencedRelation: "enterprises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_tariff_id_fkey"
            columns: ["tariff_id"]
            isOneToOne: false
            referencedRelation: "tariffs"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          enterprise_id: string | null
          full_name: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string
          enterprise_id?: string | null
          full_name?: string
          id: string
        }
        Update: {
          created_at?: string
          email?: string
          enterprise_id?: string | null
          full_name?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_enterprise_id_fkey"
            columns: ["enterprise_id"]
            isOneToOne: false
            referencedRelation: "enterprises"
            referencedColumns: ["id"]
          },
        ]
      }
      settings: {
        Row: {
          enterprise_id: string | null
          key: string
          updated_at: string
          value: number
        }
        ComputedFields: never
        Insert: {
          enterprise_id?: string | null
          key: string
          updated_at?: string
          value?: number
        }
        Update: {
          enterprise_id?: string | null
          key?: string
          updated_at?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "settings_enterprise_id_fkey"
            columns: ["enterprise_id"]
            isOneToOne: false
            referencedRelation: "enterprises"
            referencedColumns: ["id"]
          },
        ]
      }
      tariffs: {
        Row: {
          created_at: string
          enterprise_id: string | null
          id: string
          is_active: boolean
          name: string
          price_per_m2: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enterprise_id?: string | null
          id?: string
          is_active?: boolean
          name?: string
          price_per_m2?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          enterprise_id?: string | null
          id?: string
          is_active?: boolean
          name?: string
          price_per_m2?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tariffs_enterprise_id_fkey"
            columns: ["enterprise_id"]
            isOneToOne: false
            referencedRelation: "enterprises"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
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
      current_enterprise_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_super_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
    }
    Enums: {
      app_role:
        | "founder"
        | "receiver"
        | "master"
        | "admin"
        | "driver"
        | "washer"
        | "packer"
        | "super_admin"
      carpet_status: "accepted" | "in_progress" | "cleaned" | "returned"
      order_status:
        | "new"
        | "driver_accepted"
        | "at_washer"
        | "ready"
        | "return_accepted"
        | "delivered"
        | "closed"
        | "packing"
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
        "founder",
        "receiver",
        "master",
        "admin",
        "driver",
        "washer",
        "packer",
        "super_admin",
      ],
      carpet_status: ["accepted", "in_progress", "cleaned", "returned"],
      order_status: [
        "new",
        "driver_accepted",
        "at_washer",
        "ready",
        "return_accepted",
        "delivered",
        "closed",
        "packing",
      ],
    },
  },
} as const

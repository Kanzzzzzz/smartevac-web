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
      admin_profiles: {
        Row: {
          admin_id: string
          admin_name: string
          created_at: string
          role: string
        }
        Insert: {
          admin_id: string
          admin_name: string
          created_at?: string
          role?: string
        }
        Update: {
          admin_id?: string
          admin_name?: string
          created_at?: string
          role?: string
        }
        Relationships: []
      }
      admin_updates: {
        Row: {
          admin_id: string | null
          ledger_version: number
          new_value: string | null
          old_value: string | null
          source: string
          target_id: string
          target_type: string
          timestamp: string
          update_action: string
          update_id: number
        }
        Insert: {
          admin_id?: string | null
          ledger_version: number
          new_value?: string | null
          old_value?: string | null
          source?: string
          target_id: string
          target_type: string
          timestamp?: string
          update_action: string
          update_id?: never
        }
        Update: {
          admin_id?: string | null
          ledger_version?: number
          new_value?: string | null
          old_value?: string | null
          source?: string
          target_id?: string
          target_type?: string
          timestamp?: string
          update_action?: string
          update_id?: never
        }
        Relationships: [
          {
            foreignKeyName: "admin_updates_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["admin_id"]
          },
        ]
      }
      disaster_state: {
        Row: {
          activated_at: string | null
          activated_by: string | null
          hazard_type: string
          id: boolean
          level: string
          message: string | null
        }
        Insert: {
          activated_at?: string | null
          activated_by?: string | null
          hazard_type?: string
          id?: boolean
          level?: string
          message?: string | null
        }
        Update: {
          activated_at?: string | null
          activated_by?: string | null
          hazard_type?: string
          id?: boolean
          level?: string
          message?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "disaster_state_activated_by_fkey"
            columns: ["activated_by"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["admin_id"]
          },
        ]
      }
      edges: {
        Row: {
          base_weight: number
          edge_id: number
          road_name: string | null
          source_node_id: string
          target_node_id: string
          way_id: string | null
        }
        Insert: {
          base_weight: number
          edge_id?: never
          road_name?: string | null
          source_node_id: string
          target_node_id: string
          way_id?: string | null
        }
        Update: {
          base_weight?: number
          edge_id?: never
          road_name?: string | null
          source_node_id?: string
          target_node_id?: string
          way_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "edges_source_node_id_fkey"
            columns: ["source_node_id"]
            isOneToOne: false
            referencedRelation: "nodes"
            referencedColumns: ["node_id"]
          },
          {
            foreignKeyName: "edges_target_node_id_fkey"
            columns: ["target_node_id"]
            isOneToOne: false
            referencedRelation: "nodes"
            referencedColumns: ["node_id"]
          },
        ]
      }
      evacuation_centers: {
        Row: {
          center_id: number
          center_name: string
          current_occupancy: number
          current_status: string
          is_shelter: boolean
          max_capacity: number
          node_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          center_id?: never
          center_name: string
          current_occupancy?: number
          current_status?: string
          is_shelter?: boolean
          max_capacity: number
          node_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          center_id?: never
          center_name?: string
          current_occupancy?: number
          current_status?: string
          is_shelter?: boolean
          max_capacity?: number
          node_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "evacuation_centers_node_id_fkey"
            columns: ["node_id"]
            isOneToOne: false
            referencedRelation: "nodes"
            referencedColumns: ["node_id"]
          },
          {
            foreignKeyName: "evacuation_centers_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["admin_id"]
          },
        ]
      }
      help_request_submissions: {
        Row: {
          device_id: string
          submitted_at: string
        }
        Insert: {
          device_id: string
          submitted_at?: string
        }
        Update: {
          device_id?: string
          submitted_at?: string
        }
        Relationships: []
      }
      help_requests: {
        Row: {
          accuracy_m: number | null
          contact: string | null
          device_id: string
          fix_time: string | null
          latitude: number
          longitude: number
          manual_location: boolean
          note: string | null
          received_at: string
          request_id: string
          status: string
          status_at: string | null
          status_by: string | null
          tag: string
        }
        Insert: {
          accuracy_m?: number | null
          contact?: string | null
          device_id: string
          fix_time?: string | null
          latitude: number
          longitude: number
          manual_location?: boolean
          note?: string | null
          received_at?: string
          request_id: string
          status?: string
          status_at?: string | null
          status_by?: string | null
          tag: string
        }
        Update: {
          accuracy_m?: number | null
          contact?: string | null
          device_id?: string
          fix_time?: string | null
          latitude?: number
          longitude?: number
          manual_location?: boolean
          note?: string | null
          received_at?: string
          request_id?: string
          status?: string
          status_at?: string | null
          status_by?: string | null
          tag?: string
        }
        Relationships: [
          {
            foreignKeyName: "help_requests_status_by_fkey"
            columns: ["status_by"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["admin_id"]
          },
        ]
      }
      incident_markers: {
        Row: {
          active: boolean
          cleared_at: string | null
          cleared_by: string | null
          created_at: string
          created_by: string
          hazard_type: string
          latitude: number
          longitude: number
          marker_id: number
          note: string | null
        }
        Insert: {
          active?: boolean
          cleared_at?: string | null
          cleared_by?: string | null
          created_at?: string
          created_by: string
          hazard_type?: string
          latitude: number
          longitude: number
          marker_id?: never
          note?: string | null
        }
        Update: {
          active?: boolean
          cleared_at?: string | null
          cleared_by?: string | null
          created_at?: string
          created_by?: string
          hazard_type?: string
          latitude?: number
          longitude?: number
          marker_id?: never
          note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "incident_markers_cleared_by_fkey"
            columns: ["cleared_by"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["admin_id"]
          },
          {
            foreignKeyName: "incident_markers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["admin_id"]
          },
        ]
      }
      ledger_meta: {
        Row: {
          current_version: number
          graph_version: string
          id: boolean
          last_published_at: string | null
        }
        Insert: {
          current_version?: number
          graph_version?: string
          id?: boolean
          last_published_at?: string | null
        }
        Update: {
          current_version?: number
          graph_version?: string
          id?: boolean
          last_published_at?: string | null
        }
        Relationships: []
      }
      nodes: {
        Row: {
          in_scope: boolean | null
          is_shelter: boolean
          latitude: number
          longitude: number
          node_id: string
        }
        Insert: {
          in_scope?: boolean | null
          is_shelter?: boolean
          latitude: number
          longitude: number
          node_id: string
        }
        Update: {
          in_scope?: boolean | null
          is_shelter?: boolean
          latitude?: number
          longitude?: number
          node_id?: string
        }
        Relationships: []
      }
      segment_status: {
        Row: {
          expires_at: string | null
          reason: string | null
          road_name: string | null
          segment_id: string
          status: string
          updated_at: string
          updated_by: string | null
          way_id: string | null
        }
        Insert: {
          expires_at?: string | null
          reason?: string | null
          road_name?: string | null
          segment_id: string
          status: string
          updated_at?: string
          updated_by?: string | null
          way_id?: string | null
        }
        Update: {
          expires_at?: string | null
          reason?: string | null
          road_name?: string | null
          segment_id?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
          way_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "segment_status_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["admin_id"]
          },
        ]
      }
    }
    Views: {
      log_entries: {
        Row: {
          admin_id: string | null
          admin_name: string | null
          ledger_version: number | null
          new_value: string | null
          old_value: string | null
          source: string | null
          target_id: string | null
          target_type: string | null
          timestamp: string | null
          update_action: string | null
          update_id: number | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_updates_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["admin_id"]
          },
        ]
      }
      map_evacuation_centers: {
        Row: {
          center_id: number | null
          center_name: string | null
          current_occupancy: number | null
          current_status: string | null
          in_scope: boolean | null
          is_shelter: boolean | null
          latitude: number | null
          longitude: number | null
          max_capacity: number | null
          updated_at: string | null
          updated_by: string | null
        }
        Relationships: [
          {
            foreignKeyName: "evacuation_centers_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["admin_id"]
          },
        ]
      }
      map_road_segments: {
        Row: {
          base_weight: number | null
          edge_id: number | null
          in_scope: boolean | null
          reason: string | null
          road_name: string | null
          segment_id: string | null
          source_lat: number | null
          source_lng: number | null
          source_node_id: string | null
          status: string | null
          target_lat: number | null
          target_lng: number | null
          target_node_id: string | null
          updated_at: string | null
          updated_by: string | null
          way_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "edges_source_node_id_fkey"
            columns: ["source_node_id"]
            isOneToOne: false
            referencedRelation: "nodes"
            referencedColumns: ["node_id"]
          },
          {
            foreignKeyName: "edges_target_node_id_fkey"
            columns: ["target_node_id"]
            isOneToOne: false
            referencedRelation: "nodes"
            referencedColumns: ["node_id"]
          },
          {
            foreignKeyName: "segment_status_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["admin_id"]
          },
        ]
      }
    }
    Functions: {
      adjust_center_occupancy: {
        Args: { p_center_id: number; p_delta: number }
        Returns: {
          applied_delta: number
          auto_status_changed: boolean
          center_id: number
          current_occupancy: number
          ledger_version: number
          max_capacity: number
          status: string
        }[]
      }
      bump_ledger_version: { Args: never; Returns: number }
      cancel_help_request: {
        Args: { p_request_id: string }
        Returns: {
          changed: boolean
          request_id: string
          status: string
        }[]
      }
      clear_incident_marker: {
        Args: { p_marker_id: number }
        Returns: {
          active: boolean
          changed: boolean
          ledger_version: number
          marker_id: number
        }[]
      }
      get_help_request_status: {
        Args: { p_request_id: string }
        Returns: {
          received_at: string
          status: string
        }[]
      }
      is_admin: { Args: never; Returns: boolean }
      place_incident_marker: {
        Args: {
          p_hazard?: string
          p_latitude: number
          p_longitude: number
          p_note?: string
        }
        Returns: {
          created_at: string
          hazard_type: string
          latitude: number
          ledger_version: number
          longitude: number
          marker_id: number
          note: string
        }[]
      }
      set_active_disaster: {
        Args: { p_hazard: string; p_level: string; p_message?: string }
        Returns: {
          changed: boolean
          hazard_type: string
          ledger_version: number
          level: string
          message: string
        }[]
      }
      set_center_shelter: {
        Args: { p_center_id: number; p_is_shelter: boolean }
        Returns: {
          center_id: number
          changed: boolean
          is_shelter: boolean
          ledger_version: number
        }[]
      }
      set_center_status: {
        Args: { p_center_id: number; p_status: string }
        Returns: {
          center_id: number
          changed: boolean
          current_occupancy: number
          ledger_version: number
          max_capacity: number
          status: string
        }[]
      }
      set_help_request_status: {
        Args: { p_request_id: string; p_status: string }
        Returns: {
          changed: boolean
          request_id: string
          status: string
        }[]
      }
      set_segment_status: {
        Args: { p_reason?: string; p_segment_id: string; p_status: string }
        Returns: {
          ledger_version: number
          segment_id: string
          status: string
        }[]
      }
      submit_help_request: {
        Args: {
          p_accuracy_m?: number
          p_contact?: string
          p_device_id: string
          p_fix_time?: string
          p_latitude: number
          p_longitude: number
          p_manual_location?: boolean
          p_note?: string
          p_request_id: string
          p_tag: string
        }
        Returns: {
          merged: boolean
          received_at: string
          request_id: string
          status: string
        }[]
      }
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
    Enums: {},
  },
} as const

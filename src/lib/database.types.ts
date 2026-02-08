export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      clients: {
        Row: {
          id: string
          client_key: string
          name: string
          timezone: string
          auto_enabled: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          client_key: string
          name: string
          timezone?: string
          auto_enabled?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          client_key?: string
          name?: string
          timezone?: string
          auto_enabled?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          user_id: string
          client_id: string
          role: string
          full_name: string | null
          created_at: string
        }
        Insert: {
          user_id: string
          client_id: string
          role?: string
          full_name?: string | null
          created_at?: string
        }
        Update: {
          user_id?: string
          client_id?: string
          role?: string
          full_name?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          }
        ]
      }
      conversations: {
        Row: {
          id: string
          client_id: string
          conversation_key: string
          channel: string
          wa_from: string
          mode: string
          mode_set_at: string | null
          buffer_text: string | null
          buffer_status: string | null
          buffer_updated_at: string | null
          last_inbound_at: string | null
          last_inbound_text: string | null
          last_outbound_at: string | null
          created_at: string
          updated_at: string
          lead_detected_at: string | null
          lead_alert_sent_at: string | null
          last_lead_event_id: string | null
          taken_by_user_id: string | null
          taken_at: string | null
        }
        Insert: {
          id?: string
          client_id: string
          conversation_key: string
          channel: string
          wa_from: string
          mode?: string
          mode_set_at?: string | null
          buffer_text?: string | null
          buffer_status?: string | null
          buffer_updated_at?: string | null
          last_inbound_at?: string | null
          last_inbound_text?: string | null
          last_outbound_at?: string | null
          created_at?: string
          updated_at?: string
          lead_detected_at?: string | null
          lead_alert_sent_at?: string | null
          last_lead_event_id?: string | null
          taken_by_user_id?: string | null
          taken_at?: string | null
        }
        Update: {
          id?: string
          client_id?: string
          conversation_key?: string
          channel?: string
          wa_from?: string
          mode?: string
          mode_set_at?: string | null
          buffer_text?: string | null
          buffer_status?: string | null
          buffer_updated_at?: string | null
          last_inbound_at?: string | null
          last_inbound_text?: string | null
          last_outbound_at?: string | null
          created_at?: string
          updated_at?: string
          lead_detected_at?: string | null
          lead_alert_sent_at?: string | null
          last_lead_event_id?: string | null
          taken_by_user_id?: string | null
          taken_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversations_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          }
        ]
      }
      messages: {
        Row: {
          id: string
          client_id: string
          conversation_id: string
          conversation_key: string
          direction: string
          text: string | null
          provider: string | null
          provider_message_id: string | null
          meta: Json | null
          created_at: string
        }
        Insert: {
          id?: string
          client_id: string
          conversation_id: string
          conversation_key: string
          direction: string
          text?: string | null
          provider?: string | null
          provider_message_id?: string | null
          meta?: Json | null
          created_at?: string
        }
        Update: {
          id?: string
          client_id?: string
          conversation_id?: string
          conversation_key?: string
          direction?: string
          text?: string | null
          provider?: string | null
          provider_message_id?: string | null
          meta?: Json | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          }
        ]
      }
      audit_logs: {
        Row: {
          id: string
          client_id: string
          user_id: string | null
          action: string
          entity_type: string | null
          entity_id: string | null
          old_value: Json | null
          new_value: Json | null
          ip_address: string | null
          user_agent: string | null
          created_at: string
        }
        Insert: {
          id?: string
          client_id: string
          user_id?: string | null
          action: string
          entity_type?: string | null
          entity_id?: string | null
          old_value?: Json | null
          new_value?: Json | null
          ip_address?: string | null
          user_agent?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          client_id?: string
          user_id?: string | null
          action?: string
          entity_type?: string | null
          entity_id?: string | null
          old_value?: Json | null
          new_value?: Json | null
          ip_address?: string | null
          user_agent?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          }
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

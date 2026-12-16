export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      block_categories: {
        Row: {
          block_id: string
          category_id: string
          created_at: string
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          block_id: string
          category_id: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          block_id?: string
          category_id?: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'block_categories_block_id_fkey'
            columns: ['block_id']
            isOneToOne: false
            referencedRelation: 'blocks'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'block_categories_category_id_fkey'
            columns: ['category_id']
            isOneToOne: false
            referencedRelation: 'categories'
            referencedColumns: ['id']
          },
        ]
      }
      block_goals: {
        Row: {
          block_id: string
          created_at: string
          goal_id: string
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          block_id: string
          created_at?: string
          goal_id: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          block_id?: string
          created_at?: string
          goal_id?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'block_goals_block_id_fkey'
            columns: ['block_id']
            isOneToOne: false
            referencedRelation: 'blocks'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'block_goals_goal_id_fkey'
            columns: ['goal_id']
            isOneToOne: false
            referencedRelation: 'goals'
            referencedColumns: ['id']
          },
        ]
      }
      block_progress: {
        Row: {
          amount: number
          block_id: string
          created_at: string
          id: string
          logged_on: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          block_id: string
          created_at?: string
          id?: string
          logged_on: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          amount?: number
          block_id?: string
          created_at?: string
          id?: string
          logged_on?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'block_progress_block_id_fkey'
            columns: ['block_id']
            isOneToOne: false
            referencedRelation: 'blocks'
            referencedColumns: ['id']
          },
        ]
      }
      block_relations: {
        Row: {
          block_a: string
          block_b: string
          created_at: string
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          block_a: string
          block_b: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          block_a?: string
          block_b?: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'block_relations_block_a_fkey'
            columns: ['block_a']
            isOneToOne: false
            referencedRelation: 'blocks'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'block_relations_block_b_fkey'
            columns: ['block_b']
            isOneToOne: false
            referencedRelation: 'blocks'
            referencedColumns: ['id']
          },
        ]
      }
      block_tags: {
        Row: {
          block_id: string
          created_at: string
          id: string
          tag_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          block_id: string
          created_at?: string
          id?: string
          tag_id: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          block_id?: string
          created_at?: string
          id?: string
          tag_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'block_tags_block_id_fkey'
            columns: ['block_id']
            isOneToOne: false
            referencedRelation: 'blocks'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'block_tags_tag_id_fkey'
            columns: ['tag_id']
            isOneToOne: false
            referencedRelation: 'tags'
            referencedColumns: ['id']
          },
        ]
      }
      blocks: {
        Row: {
          archived_at: string | null
          ask_rating: boolean
          completion_kind: string
          counts_by: string
          created_at: string
          description: string
          end_date: string | null
          end_time: string | null
          follows_parent: boolean
          frequency_id: string | null
          goal_amount: number | null
          goal_unit: string | null
          habit_direction: string | null
          habit_id: string | null
          icon: string | null
          id: string
          pane_position: number | null
          parent_day: string | null
          parent_id: string | null
          parent_rule: string
          period: string | null
          priority_id: string | null
          rating: number | null
          rating_note: string
          rating_of: number | null
          rating_scale_id: string | null
          recurrence_kind: string
          recurrence_rule: string | null
          remind_at: string | null
          remind_before: number | null
          reminder_off: boolean
          repeat_until: string | null
          replaced_by: string | null
          start_date: string | null
          start_time: string | null
          status: string | null
          time_zone: string | null
          times_per_period: number | null
          title: string
          type_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          ask_rating?: boolean
          completion_kind?: string
          counts_by?: string
          created_at?: string
          description?: string
          end_date?: string | null
          end_time?: string | null
          follows_parent?: boolean
          frequency_id?: string | null
          goal_amount?: number | null
          goal_unit?: string | null
          habit_direction?: string | null
          habit_id?: string | null
          icon?: string | null
          id?: string
          pane_position?: number | null
          parent_day?: string | null
          parent_id?: string | null
          parent_rule?: string
          period?: string | null
          priority_id?: string | null
          rating?: number | null
          rating_note?: string
          rating_of?: number | null
          rating_scale_id?: string | null
          recurrence_kind?: string
          recurrence_rule?: string | null
          remind_at?: string | null
          remind_before?: number | null
          reminder_off?: boolean
          repeat_until?: string | null
          replaced_by?: string | null
          start_date?: string | null
          start_time?: string | null
          status?: string | null
          time_zone?: string | null
          times_per_period?: number | null
          title: string
          type_id: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived_at?: string | null
          ask_rating?: boolean
          completion_kind?: string
          counts_by?: string
          created_at?: string
          description?: string
          end_date?: string | null
          end_time?: string | null
          follows_parent?: boolean
          frequency_id?: string | null
          goal_amount?: number | null
          goal_unit?: string | null
          habit_direction?: string | null
          habit_id?: string | null
          icon?: string | null
          id?: string
          pane_position?: number | null
          parent_day?: string | null
          parent_id?: string | null
          parent_rule?: string
          period?: string | null
          priority_id?: string | null
          rating?: number | null
          rating_note?: string
          rating_of?: number | null
          rating_scale_id?: string | null
          recurrence_kind?: string
          recurrence_rule?: string | null
          remind_at?: string | null
          remind_before?: number | null
          reminder_off?: boolean
          repeat_until?: string | null
          replaced_by?: string | null
          start_date?: string | null
          start_time?: string | null
          status?: string | null
          time_zone?: string | null
          times_per_period?: number | null
          title?: string
          type_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'blocks_frequency_id_fkey'
            columns: ['frequency_id']
            isOneToOne: false
            referencedRelation: 'frequencies'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'blocks_parent_id_fkey'
            columns: ['parent_id']
            isOneToOne: false
            referencedRelation: 'blocks'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'blocks_priority_id_fkey'
            columns: ['priority_id']
            isOneToOne: false
            referencedRelation: 'priorities'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'blocks_rating_scale_id_fkey'
            columns: ['rating_scale_id']
            isOneToOne: false
            referencedRelation: 'rating_scales'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'blocks_replaced_by_fkey'
            columns: ['replaced_by']
            isOneToOne: false
            referencedRelation: 'blocks'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'blocks_type_id_fkey'
            columns: ['type_id']
            isOneToOne: false
            referencedRelation: 'types'
            referencedColumns: ['id']
          },
        ]
      }
      categories: {
        Row: {
          color: string
          created_at: string
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          name: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      focus_groups: {
        Row: {
          created_at: string
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      frequencies: {
        Row: {
          created_at: string
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      goal_checklist_items: {
        Row: {
          created_at: string
          done: boolean
          goal_id: string
          id: string
          position: number
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          done?: boolean
          goal_id: string
          id?: string
          position?: number
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          done?: boolean
          goal_id?: string
          id?: string
          position?: number
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'goal_checklist_items_goal_id_fkey'
            columns: ['goal_id']
            isOneToOne: false
            referencedRelation: 'goals'
            referencedColumns: ['id']
          },
        ]
      }
      goals: {
        Row: {
          created_at: string
          description: string
          id: string
          parent_id: string | null
          status: string
          target_date: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          parent_id?: string | null
          status?: string
          target_date?: string | null
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          parent_id?: string | null
          status?: string
          target_date?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'goals_parent_id_fkey'
            columns: ['parent_id']
            isOneToOne: false
            referencedRelation: 'goals'
            referencedColumns: ['id']
          },
        ]
      }
      hidden_title_suggestions: {
        Row: {
          created_at: string
          id: string
          title_key: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          title_key: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          title_key?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      journal_entries: {
        Row: {
          body: string
          color: string
          created_at: string
          entry_date: string
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          color?: string
          created_at?: string
          entry_date: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          body?: string
          color?: string
          created_at?: string
          entry_date?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      metric_entries: {
        Row: {
          created_at: string
          id: string
          logged_on: string
          metric_id: string
          note: string
          updated_at: string
          user_id: string
          value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          logged_on: string
          metric_id: string
          note?: string
          updated_at?: string
          user_id?: string
          value: number
        }
        Update: {
          created_at?: string
          id?: string
          logged_on?: string
          metric_id?: string
          note?: string
          updated_at?: string
          user_id?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: 'metric_entries_metric_id_fkey'
            columns: ['metric_id']
            isOneToOne: false
            referencedRelation: 'metrics'
            referencedColumns: ['id']
          },
        ]
      }
      metrics: {
        Row: {
          color: string | null
          created_at: string
          icon: string | null
          id: string
          is_default: boolean
          kind: string
          name: string
          options: Json | null
          rating_max: number | null
          unit: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          icon?: string | null
          id?: string
          is_default?: boolean
          kind: string
          name: string
          options?: Json | null
          rating_max?: number | null
          unit?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          color?: string | null
          created_at?: string
          icon?: string | null
          id?: string
          is_default?: boolean
          kind?: string
          name?: string
          options?: Json | null
          rating_max?: number | null
          unit?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      occurrences: {
        Row: {
          added: boolean
          block_id: string
          created_at: string
          duration_minutes: number | null
          id: string
          moved_to: string | null
          occurs_at: string
          occurs_on: string
          overrides: Json | null
          pane_position: number | null
          rating: number | null
          rating_note: string
          rating_of: number | null
          removed: boolean
          start_time: string | null
          status: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          added?: boolean
          block_id: string
          created_at?: string
          duration_minutes?: number | null
          id?: string
          moved_to?: string | null
          occurs_at?: string
          occurs_on: string
          overrides?: Json | null
          pane_position?: number | null
          rating?: number | null
          rating_note?: string
          rating_of?: number | null
          removed?: boolean
          start_time?: string | null
          status?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          added?: boolean
          block_id?: string
          created_at?: string
          duration_minutes?: number | null
          id?: string
          moved_to?: string | null
          occurs_at?: string
          occurs_on?: string
          overrides?: Json | null
          pane_position?: number | null
          rating?: number | null
          rating_note?: string
          rating_of?: number | null
          removed?: boolean
          start_time?: string | null
          status?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'occurrences_block_id_fkey'
            columns: ['block_id']
            isOneToOne: false
            referencedRelation: 'blocks'
            referencedColumns: ['id']
          },
        ]
      }
      priorities: {
        Row: {
          created_at: string
          id: string
          is_none: boolean
          name: string
          position: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_none?: boolean
          name: string
          position: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_none?: boolean
          name?: string
          position?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          id: string
          name: string
          updated_at: string
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          updated_at?: string
          user_id?: string
          username: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
          username?: string
        }
        Relationships: []
      }
      push_devices: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          label: string
          p256dh: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          label?: string
          p256dh: string
          user_id?: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          label?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      push_messages: {
        Row: {
          acted_at: string | null
          block_id: string | null
          body: string
          can_complete: boolean
          created_at: string
          device_id: string | null
          id: string
          kind: string
          occurs_at: string | null
          occurs_on: string | null
          send_at: string
          sent_at: string | null
          snoozed: boolean
          title: string
          token: string
          url: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acted_at?: string | null
          block_id?: string | null
          body?: string
          can_complete?: boolean
          created_at?: string
          device_id?: string | null
          id?: string
          kind?: string
          occurs_at?: string | null
          occurs_on?: string | null
          send_at?: string
          sent_at?: string | null
          snoozed?: boolean
          title: string
          token?: string
          url?: string
          user_id?: string
        }
        Update: {
          acted_at?: string | null
          block_id?: string | null
          body?: string
          can_complete?: boolean
          created_at?: string
          device_id?: string | null
          id?: string
          kind?: string
          occurs_at?: string | null
          occurs_on?: string | null
          send_at?: string
          sent_at?: string | null
          snoozed?: boolean
          title?: string
          token?: string
          url?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'push_messages_block_id_fkey'
            columns: ['block_id']
            isOneToOne: false
            referencedRelation: 'blocks'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'push_messages_device_id_fkey'
            columns: ['device_id']
            isOneToOne: false
            referencedRelation: 'push_devices'
            referencedColumns: ['id']
          },
        ]
      }
      rating_scales: {
        Row: {
          created_at: string
          id: string
          is_default: boolean
          name: string
          steps: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_default?: boolean
          name: string
          steps: string[]
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_default?: boolean
          name?: string
          steps?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      schedule_template_items: {
        Row: {
          block_id: string | null
          category_ids: string[]
          created_at: string
          description: string
          duration_minutes: number | null
          icon: string | null
          id: string
          priority_id: string | null
          start_time: string | null
          tag_ids: string[]
          template_id: string
          title: string | null
          type_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          block_id?: string | null
          category_ids?: string[]
          created_at?: string
          description?: string
          duration_minutes?: number | null
          icon?: string | null
          id?: string
          priority_id?: string | null
          start_time?: string | null
          tag_ids?: string[]
          template_id: string
          title?: string | null
          type_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          block_id?: string | null
          category_ids?: string[]
          created_at?: string
          description?: string
          duration_minutes?: number | null
          icon?: string | null
          id?: string
          priority_id?: string | null
          start_time?: string | null
          tag_ids?: string[]
          template_id?: string
          title?: string | null
          type_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'schedule_template_items_block_id_fkey'
            columns: ['block_id']
            isOneToOne: false
            referencedRelation: 'blocks'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'schedule_template_items_priority_id_fkey'
            columns: ['priority_id']
            isOneToOne: false
            referencedRelation: 'priorities'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'schedule_template_items_template_id_fkey'
            columns: ['template_id']
            isOneToOne: false
            referencedRelation: 'schedule_templates'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'schedule_template_items_type_id_fkey'
            columns: ['type_id']
            isOneToOne: false
            referencedRelation: 'types'
            referencedColumns: ['id']
          },
        ]
      }
      schedule_templates: {
        Row: {
          created_at: string
          description: string
          group_id: string | null
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          group_id?: string | null
          id?: string
          name: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          description?: string
          group_id?: string | null
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'schedule_templates_group_id_fkey'
            columns: ['group_id']
            isOneToOne: false
            referencedRelation: 'focus_groups'
            referencedColumns: ['id']
          },
        ]
      }
      settings: {
        Row: {
          cancelled_display: string
          completed_display: string
          created_at: string
          default_category_id: string | null
          default_duration_minutes: number
          group_order: NonNullable<Json>
          hidden_category_ids: string[]
          id: string
          matrix_important_priorities: string[] | null
          matrix_urgent_days: number
          metrics_view: string
          reminder_minutes: number
          skipped_display: string
          snooze_minutes: number
          subblocks_collapsed: boolean
          theme_color: string
          updated_at: string
          user_id: string
          week_starts_on: string
        }
        ComputedFields: never
        Insert: {
          cancelled_display?: string
          completed_display?: string
          created_at?: string
          default_category_id?: string | null
          default_duration_minutes?: number
          group_order?: NonNullable<Json>
          hidden_category_ids?: string[]
          id?: string
          matrix_important_priorities?: string[] | null
          matrix_urgent_days?: number
          metrics_view?: string
          reminder_minutes?: number
          skipped_display?: string
          snooze_minutes?: number
          subblocks_collapsed?: boolean
          theme_color?: string
          updated_at?: string
          user_id?: string
          week_starts_on?: string
        }
        Update: {
          cancelled_display?: string
          completed_display?: string
          created_at?: string
          default_category_id?: string | null
          default_duration_minutes?: number
          group_order?: NonNullable<Json>
          hidden_category_ids?: string[]
          id?: string
          matrix_important_priorities?: string[] | null
          matrix_urgent_days?: number
          metrics_view?: string
          reminder_minutes?: number
          skipped_display?: string
          snooze_minutes?: number
          subblocks_collapsed?: boolean
          theme_color?: string
          updated_at?: string
          user_id?: string
          week_starts_on?: string
        }
        Relationships: [
          {
            foreignKeyName: 'settings_default_category_id_fkey'
            columns: ['default_category_id']
            isOneToOne: false
            referencedRelation: 'categories'
            referencedColumns: ['id']
          },
        ]
      }
      tags: {
        Row: {
          color: string
          created_at: string
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          name: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      types: {
        Row: {
          auto_completes: boolean
          created_at: string
          description: string
          id: string
          is_default: boolean
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auto_completes?: boolean
          created_at?: string
          description?: string
          id?: string
          is_default?: boolean
          name: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          auto_completes?: boolean
          created_at?: string
          description?: string
          id?: string
          is_default?: boolean
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_progress: { Args: { day: string; delta: number; target: string }; Returns: number }
      archive_block_tree: { Args: { archive?: boolean; target: string }; Returns: undefined }
      change_series: {
        Args: {
          change_pane?: boolean
          change_time?: boolean
          from_day?: string
          new_end?: string
          new_end_days?: number
          new_pane?: number
          new_start?: string
          target: string
        }
        Returns: undefined
      }
      convert_habits_to_records: { Args: Record<PropertyKey, never>; Returns: undefined }
      delete_block_tree: { Args: { target: string }; Returns: undefined }
      detach_day: {
        Args: {
          day_at: string
          day_on: string
          new_end_date: string
          new_end_time: string
          new_start_date: string
          new_start_time: string
          new_time_zone: string
          target: string
        }
        Returns: string
      }
      is_setup_complete: { Args: Record<PropertyKey, never>; Returns: boolean }
      push_action: { Args: { action: string; message_token: string }; Returns: string }
      remove_day: { Args: { day_at: string; day_on: string; target: string }; Returns: undefined }
      replace_reminders: { Args: { open: string[]; planned: Json }; Returns: undefined }
      seed_feeling: { Args: { target: string }; Returns: undefined }
      seed_focus_groups: { Args: { target: string }; Returns: undefined }
      seed_frequency_defaults: { Args: { target: string }; Returns: undefined }
      seed_rating_defaults: { Args: { target: string }; Returns: undefined }
      seed_template_defaults: { Args: { target: string }; Returns: undefined }
      send_due_pushes: { Args: Record<PropertyKey, never>; Returns: undefined }
      shift_series: {
        Args: {
          day_shift: number
          from_day?: string
          moved_weekday?: number
          new_rule: string
          start_shift: number
          target: string
        }
        Returns: string
      }
      split_series: { Args: { from_day: string; target: string }; Returns: string }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const

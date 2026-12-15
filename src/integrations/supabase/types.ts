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
      ajustes_extras_folha: {
        Row: {
          colaborador_id: string
          colaborador_nome: string
          created_at: string
          data_pagamento: string
          horas100: number
          horas50: number
          id: string
          motivo: string
          periodo_fim: string
          periodo_inicio: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          colaborador_id: string
          colaborador_nome: string
          created_at?: string
          data_pagamento: string
          horas100?: number
          horas50?: number
          id?: string
          motivo: string
          periodo_fim: string
          periodo_inicio: string
          updated_at?: string
        }
        Update: {
          colaborador_id?: string
          colaborador_nome?: string
          created_at?: string
          data_pagamento?: string
          horas100?: number
          horas50?: number
          id?: string
          motivo?: string
          periodo_fim?: string
          periodo_inicio?: string
          updated_at?: string
        }
        Relationships: []
      }
      colaboradores: {
        Row: {
          ativo: boolean
          chave_pix: string | null
          cpf: string
          created_at: string
          funcao: string
          id: string
          nome: string
          recebe_extra: boolean
          salario: number | null
          tipo_recebimento: string
          updated_at: string
          valor_diaria: number | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          chave_pix?: string | null
          cpf: string
          created_at?: string
          funcao: string
          id?: string
          nome: string
          recebe_extra?: boolean
          salario?: number | null
          tipo_recebimento?: string
          updated_at?: string
          valor_diaria?: number | null
        }
        Update: {
          ativo?: boolean
          chave_pix?: string | null
          cpf?: string
          created_at?: string
          funcao?: string
          id?: string
          nome?: string
          recebe_extra?: boolean
          salario?: number | null
          tipo_recebimento?: string
          updated_at?: string
          valor_diaria?: number | null
        }
        Relationships: []
      }
      configuracoes: {
        Row: {
          divisor: number
          id: number
          pct100: number
          pct50: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          divisor?: number
          id?: number
          pct100?: number
          pct50?: number
          updated_at?: string
        }
        Update: {
          divisor?: number
          id?: number
          pct100?: number
          pct50?: number
          updated_at?: string
        }
        Relationships: []
      }
      entregas_epi: {
        Row: {
          assinatura_confirmada: boolean
          ca: string
          colaborador_funcao: string
          colaborador_id: string
          colaborador_nome: string
          created_at: string
          data_entrega: string
          equipamento: string
          id: string
          observacoes: string
          quantidade: number
          responsavel: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assinatura_confirmada?: boolean
          ca?: string
          colaborador_funcao: string
          colaborador_id: string
          colaborador_nome: string
          created_at?: string
          data_entrega: string
          equipamento: string
          id?: string
          observacoes?: string
          quantidade: number
          responsavel?: string
          updated_at?: string
        }
        Update: {
          assinatura_confirmada?: boolean
          ca?: string
          colaborador_funcao?: string
          colaborador_id?: string
          colaborador_nome?: string
          created_at?: string
          data_entrega?: string
          equipamento?: string
          id?: string
          observacoes?: string
          quantidade?: number
          responsavel?: string
          updated_at?: string
        }
        Relationships: []
      }
      fechamentos_folha: {
        Row: {
          created_at: string
          data_pagamento: string
          id: string
          itens: NonNullable<Json>
          periodo_fim: string
          periodo_inicio: string
          tipo_folha: string
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_pagamento: string
          id?: string
          itens?: NonNullable<Json>
          periodo_fim: string
          periodo_inicio: string
          tipo_folha?: string
          total?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          data_pagamento?: string
          id?: string
          itens?: NonNullable<Json>
          periodo_fim?: string
          periodo_inicio?: string
          tipo_folha?: string
          total?: number
          updated_at?: string
        }
        Relationships: []
      }
      feriados: {
        Row: {
          created_at: string
          data: string
          descricao: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data: string
          descricao?: string | null
        }
        Update: {
          created_at?: string
          data?: string
          descricao?: string | null
        }
        Relationships: []
      }
      observacoes: {
        Row: {
          colaborador_id: string | null
          created_at: string
          data: string
          id: string
          texto: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          colaborador_id?: string | null
          created_at?: string
          data: string
          id?: string
          texto: string
          updated_at?: string
        }
        Update: {
          colaborador_id?: string | null
          created_at?: string
          data?: string
          id?: string
          texto?: string
          updated_at?: string
        }
        Relationships: []
      }
      registros_dia: {
        Row: {
          colaborador_id: string
          created_at: string
          data: string
          entrada_min: number | null
          horas_manuais: number | null
          id: string
          saida_min: number | null
          status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          colaborador_id: string
          created_at?: string
          data: string
          entrada_min?: number | null
          horas_manuais?: number | null
          id?: string
          saida_min?: number | null
          status?: string | null
          updated_at?: string
        }
        Update: {
          colaborador_id?: string
          created_at?: string
          data?: string
          entrada_min?: number | null
          horas_manuais?: number | null
          id?: string
          saida_min?: number | null
          status?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "registros_dia_colaborador_id_fkey"
            columns: ["colaborador_id"]
            isOneToOne: false
            referencedRelation: "colaboradores"
            referencedColumns: ["id"]
          },
        ]
      }
      salarios_funcao: {
        Row: {
          created_at: string
          funcao: string
          salario: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          funcao: string
          salario?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          funcao?: string
          salario?: number
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      aplicar_recalculo_sabados_rjr: {
        Args: { ajustes: Json; folhas: Json }
        Returns: undefined
      }
      restaurar_backup_rjr: { Args: { backup: Json }; Returns: undefined }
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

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
      accessories: {
        Row: {
          ativo: boolean
          categoria: string | null
          codigo: string | null
          created_at: string
          data_fim_oferta: string | null
          id: string
          nome: string
          preco: number | null
          precos_planos: Json
          sku: string | null
        }
        Insert: {
          ativo?: boolean
          categoria?: string | null
          codigo?: string | null
          created_at?: string
          data_fim_oferta?: string | null
          id?: string
          nome: string
          preco?: number | null
          precos_planos?: Json
          sku?: string | null
        }
        Update: {
          ativo?: boolean
          categoria?: string | null
          codigo?: string | null
          created_at?: string
          data_fim_oferta?: string | null
          id?: string
          nome?: string
          preco?: number | null
          precos_planos?: Json
          sku?: string | null
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: Json
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: []
      }
      attendances: {
        Row: {
          acessorios: Json
          aparelho_atual_marca: string | null
          aparelho_atual_memoria: string | null
          aparelho_atual_modelo: string | null
          cep: string | null
          cliente_nome: string | null
          consultor_id: string
          contatos_whatsapp: Json
          created_at: string
          device_id: string | null
          finalizado_em: string | null
          forma_pagamento: number | null
          gasto_atual: number | null
          id: string
          internet_plan_id: string | null
          motivo_nao_fechamento: string | null
          motivo_visita: string | null
          objecao: string | null
          observacao: string | null
          operadora_atual: string | null
          plan_id: string | null
          plan_movimentacao: string | null
          preco_aparelho: number | null
          protecao_valor: number | null
          qtd_linhas: number | null
          rocha: Json
          seguro_total_consultado_em: string | null
          seguro_total_consultado_por: string | null
          seguro_total_valor: number | null
          servicos: Json
          status: string
          store_id: string | null
          telefone: string | null
          total_plano: number | null
          total_produtos: number | null
          treinamento: boolean
          updated_at: string
          valoriza: string[] | null
        }
        Insert: {
          acessorios?: Json
          aparelho_atual_marca?: string | null
          aparelho_atual_memoria?: string | null
          aparelho_atual_modelo?: string | null
          cep?: string | null
          cliente_nome?: string | null
          consultor_id: string
          contatos_whatsapp?: Json
          created_at?: string
          device_id?: string | null
          finalizado_em?: string | null
          forma_pagamento?: number | null
          gasto_atual?: number | null
          id?: string
          internet_plan_id?: string | null
          motivo_nao_fechamento?: string | null
          motivo_visita?: string | null
          objecao?: string | null
          observacao?: string | null
          operadora_atual?: string | null
          plan_id?: string | null
          plan_movimentacao?: string | null
          preco_aparelho?: number | null
          protecao_valor?: number | null
          qtd_linhas?: number | null
          rocha?: Json
          seguro_total_consultado_em?: string | null
          seguro_total_consultado_por?: string | null
          seguro_total_valor?: number | null
          servicos?: Json
          status?: string
          store_id?: string | null
          telefone?: string | null
          total_plano?: number | null
          total_produtos?: number | null
          treinamento?: boolean
          updated_at?: string
          valoriza?: string[] | null
        }
        Update: {
          acessorios?: Json
          aparelho_atual_marca?: string | null
          aparelho_atual_memoria?: string | null
          aparelho_atual_modelo?: string | null
          cep?: string | null
          cliente_nome?: string | null
          consultor_id?: string
          contatos_whatsapp?: Json
          created_at?: string
          device_id?: string | null
          finalizado_em?: string | null
          forma_pagamento?: number | null
          gasto_atual?: number | null
          id?: string
          internet_plan_id?: string | null
          motivo_nao_fechamento?: string | null
          motivo_visita?: string | null
          objecao?: string | null
          observacao?: string | null
          operadora_atual?: string | null
          plan_id?: string | null
          plan_movimentacao?: string | null
          preco_aparelho?: number | null
          protecao_valor?: number | null
          qtd_linhas?: number | null
          rocha?: Json
          seguro_total_consultado_em?: string | null
          seguro_total_consultado_por?: string | null
          seguro_total_valor?: number | null
          servicos?: Json
          status?: string
          store_id?: string | null
          telefone?: string | null
          total_plano?: number | null
          total_produtos?: number | null
          treinamento?: boolean
          updated_at?: string
          valoriza?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "attendances_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendances_internet_plan_id_fkey"
            columns: ["internet_plan_id"]
            isOneToOne: false
            referencedRelation: "internet_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendances_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendances_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          campo: string | null
          created_at: string
          id: string
          registro_id: string | null
          tabela: string
          user_id: string | null
          valor_anterior: string | null
          valor_novo: string | null
        }
        Insert: {
          campo?: string | null
          created_at?: string
          id?: string
          registro_id?: string | null
          tabela: string
          user_id?: string | null
          valor_anterior?: string | null
          valor_novo?: string | null
        }
        Update: {
          campo?: string | null
          created_at?: string
          id?: string
          registro_id?: string | null
          tabela?: string
          user_id?: string | null
          valor_anterior?: string | null
          valor_novo?: string | null
        }
        Relationships: []
      }
      comparison_cache: {
        Row: {
          chave: string
          created_at: string
          resultado: Json
        }
        Insert: {
          chave: string
          created_at?: string
          resultado: Json
        }
        Update: {
          chave?: string
          created_at?: string
          resultado?: Json
        }
        Relationships: []
      }
      device_specs: {
        Row: {
          ano: number | null
          armazenamento: string | null
          atualizado_em: string
          bateria: string | null
          camera_frontal: string | null
          camera_principal: string | null
          carregamento: string | null
          carregamento_sem_fio: string | null
          device_id: string | null
          esim: boolean | null
          fonte: string | null
          id: string
          marca: string
          memoria: string | null
          modelo: string
          nfc: boolean | null
          processador: string | null
          ram: string | null
          recursos: string | null
          rede_5g: boolean | null
          resistencia_agua: string | null
          sistema: string | null
          taxa_atualizacao: string | null
          tela: string | null
          teleobjetiva: string | null
          tipo_tela: string | null
          ultrawide: string | null
          video: string | null
        }
        Insert: {
          ano?: number | null
          armazenamento?: string | null
          atualizado_em?: string
          bateria?: string | null
          camera_frontal?: string | null
          camera_principal?: string | null
          carregamento?: string | null
          carregamento_sem_fio?: string | null
          device_id?: string | null
          esim?: boolean | null
          fonte?: string | null
          id?: string
          marca: string
          memoria?: string | null
          modelo: string
          nfc?: boolean | null
          processador?: string | null
          ram?: string | null
          recursos?: string | null
          rede_5g?: boolean | null
          resistencia_agua?: string | null
          sistema?: string | null
          taxa_atualizacao?: string | null
          tela?: string | null
          teleobjetiva?: string | null
          tipo_tela?: string | null
          ultrawide?: string | null
          video?: string | null
        }
        Update: {
          ano?: number | null
          armazenamento?: string | null
          atualizado_em?: string
          bateria?: string | null
          camera_frontal?: string | null
          camera_principal?: string | null
          carregamento?: string | null
          carregamento_sem_fio?: string | null
          device_id?: string | null
          esim?: boolean | null
          fonte?: string | null
          id?: string
          marca?: string
          memoria?: string | null
          modelo?: string
          nfc?: boolean | null
          processador?: string | null
          ram?: string | null
          recursos?: string | null
          rede_5g?: boolean | null
          resistencia_agua?: string | null
          sistema?: string | null
          taxa_atualizacao?: string | null
          tela?: string | null
          teleobjetiva?: string | null
          tipo_tela?: string | null
          ultrawide?: string | null
          video?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "device_specs_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["id"]
          },
        ]
      }
      devices: {
        Row: {
          ativo: boolean
          categoria_mkt: string | null
          codigo: string | null
          cor: string | null
          created_at: string
          data_fim_oferta: string | null
          descricao_sap: string | null
          id: string
          marca: string
          memoria: string | null
          modelo: string
          plano_referencia: string | null
          preco_avulso: number | null
          preco_base: number | null
          preco_com_plano: number | null
          preco_pre: number | null
          precos_planos: Json
          precos_trade_in: Json
          price_version_id: string | null
          seguro_completo: number | null
          seguro_quebra: number | null
          seguro_roubo_furto: number | null
          sku: string | null
          tecnologia: string | null
        }
        Insert: {
          ativo?: boolean
          categoria_mkt?: string | null
          codigo?: string | null
          cor?: string | null
          created_at?: string
          data_fim_oferta?: string | null
          descricao_sap?: string | null
          id?: string
          marca: string
          memoria?: string | null
          modelo: string
          plano_referencia?: string | null
          preco_avulso?: number | null
          preco_base?: number | null
          preco_com_plano?: number | null
          preco_pre?: number | null
          precos_planos?: Json
          precos_trade_in?: Json
          price_version_id?: string | null
          seguro_completo?: number | null
          seguro_quebra?: number | null
          seguro_roubo_furto?: number | null
          sku?: string | null
          tecnologia?: string | null
        }
        Update: {
          ativo?: boolean
          categoria_mkt?: string | null
          codigo?: string | null
          cor?: string | null
          created_at?: string
          data_fim_oferta?: string | null
          descricao_sap?: string | null
          id?: string
          marca?: string
          memoria?: string | null
          modelo?: string
          plano_referencia?: string | null
          preco_avulso?: number | null
          preco_base?: number | null
          preco_com_plano?: number | null
          preco_pre?: number | null
          precos_planos?: Json
          precos_trade_in?: Json
          price_version_id?: string | null
          seguro_completo?: number | null
          seguro_quebra?: number | null
          seguro_roubo_furto?: number | null
          sku?: string | null
          tecnologia?: string | null
        }
        Relationships: []
      }
      favorites: {
        Row: {
          created_at: string
          id: string
          ref_id: string
          tipo: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          ref_id: string
          tipo: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          ref_id?: string
          tipo?: string
          user_id?: string
        }
        Relationships: []
      }
      insurance_products: {
        Row: {
          ativo: boolean
          created_at: string
          id: string
          nome: string
          observacao: string | null
          preco: number | null
          tipo: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: string
          nome: string
          observacao?: string | null
          preco?: number | null
          tipo?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: string
          nome?: string
          observacao?: string | null
          preco?: number | null
          tipo?: string
        }
        Relationships: []
      }
      internet_plans: {
        Row: {
          ativo: boolean
          beneficios: string | null
          created_at: string
          franquia: string | null
          id: string
          modem: string | null
          nome: string
          preco: number | null
          tecnologia: string | null
          velocidade: string | null
        }
        Insert: {
          ativo?: boolean
          beneficios?: string | null
          created_at?: string
          franquia?: string | null
          id?: string
          modem?: string | null
          nome: string
          preco?: number | null
          tecnologia?: string | null
          velocidade?: string | null
        }
        Update: {
          ativo?: boolean
          beneficios?: string | null
          created_at?: string
          franquia?: string | null
          id?: string
          modem?: string | null
          nome?: string
          preco?: number | null
          tecnologia?: string | null
          velocidade?: string | null
        }
        Relationships: []
      }
      offer_map_versions: {
        Row: {
          arquivo: string
          ativa: boolean
          created_at: string
          criado_por: string | null
          id: string
          planos: Json
        }
        Insert: {
          arquivo: string
          ativa?: boolean
          created_at?: string
          criado_por?: string | null
          id?: string
          planos?: Json
        }
        Update: {
          arquivo?: string
          ativa?: boolean
          created_at?: string
          criado_por?: string | null
          id?: string
          planos?: Json
        }
        Relationships: []
      }
      performance_imports: {
        Row: {
          arquivo: string
          consultores: number
          created_at: string
          erros: Json
          id: string
          lojas: number
          pendencias: number
          reference_date: string
          registros: number
          status: string
          uploaded_by: string | null
        }
        Insert: {
          arquivo: string
          consultores?: number
          created_at?: string
          erros?: Json
          id?: string
          lojas?: number
          pendencias?: number
          reference_date: string
          registros?: number
          status?: string
          uploaded_by?: string | null
        }
        Update: {
          arquivo?: string
          consultores?: number
          created_at?: string
          erros?: Json
          id?: string
          lojas?: number
          pendencias?: number
          reference_date?: string
          registros?: number
          status?: string
          uploaded_by?: string | null
        }
        Relationships: []
      }
      performance_links: {
        Row: {
          consultor_chave: string
          consultor_nome: string | null
          filial_chave: string
          filial_nome: string | null
          id: string
          ignorado: boolean
          store_id: string | null
          tipo: string
          user_id: string | null
        }
        Insert: {
          consultor_chave?: string
          consultor_nome?: string | null
          filial_chave: string
          filial_nome?: string | null
          id?: string
          ignorado?: boolean
          store_id?: string | null
          tipo: string
          user_id?: string | null
        }
        Update: {
          consultor_chave?: string
          consultor_nome?: string | null
          filial_chave?: string
          filial_nome?: string | null
          id?: string
          ignorado?: boolean
          store_id?: string | null
          tipo?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "performance_links_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      performance_snapshots: {
        Row: {
          ating_medio_planilha: number | null
          atingimento: number | null
          consultant_id: string | null
          consultor_chave: string
          consultor_nome: string | null
          created_at: string
          dias_mes: number | null
          dias_realizados: number | null
          dias_restantes: number | null
          falta: number | null
          filial_chave: string
          filial_nome: string
          id: string
          import_id: string | null
          media_diaria: number | null
          meta: number | null
          necessidade_diaria: number | null
          pillar_slug: string
          projecao: number | null
          projecao_pct: number | null
          ranking_geral: number | null
          ranking_pilar: number | null
          ranking_pilar_total: number | null
          ranking_total: number | null
          realizado: number | null
          reference_date: string
          store_id: string | null
          tendencia_planilha: number | null
        }
        Insert: {
          ating_medio_planilha?: number | null
          atingimento?: number | null
          consultant_id?: string | null
          consultor_chave?: string
          consultor_nome?: string | null
          created_at?: string
          dias_mes?: number | null
          dias_realizados?: number | null
          dias_restantes?: number | null
          falta?: number | null
          filial_chave: string
          filial_nome: string
          id?: string
          import_id?: string | null
          media_diaria?: number | null
          meta?: number | null
          necessidade_diaria?: number | null
          pillar_slug: string
          projecao?: number | null
          projecao_pct?: number | null
          ranking_geral?: number | null
          ranking_pilar?: number | null
          ranking_pilar_total?: number | null
          ranking_total?: number | null
          realizado?: number | null
          reference_date: string
          store_id?: string | null
          tendencia_planilha?: number | null
        }
        Update: {
          ating_medio_planilha?: number | null
          atingimento?: number | null
          consultant_id?: string | null
          consultor_chave?: string
          consultor_nome?: string | null
          created_at?: string
          dias_mes?: number | null
          dias_realizados?: number | null
          dias_restantes?: number | null
          falta?: number | null
          filial_chave?: string
          filial_nome?: string
          id?: string
          import_id?: string | null
          media_diaria?: number | null
          meta?: number | null
          necessidade_diaria?: number | null
          pillar_slug?: string
          projecao?: number | null
          projecao_pct?: number | null
          ranking_geral?: number | null
          ranking_pilar?: number | null
          ranking_pilar_total?: number | null
          ranking_total?: number | null
          realizado?: number | null
          reference_date?: string
          store_id?: string | null
          tendencia_planilha?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "performance_snapshots_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "performance_imports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "performance_snapshots_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      pillars: {
        Row: {
          aliases: string[]
          ativo: boolean
          id: string
          nome: string
          ordem: number
          slug: string
        }
        Insert: {
          aliases?: string[]
          ativo?: boolean
          id?: string
          nome: string
          ordem?: number
          slug: string
        }
        Update: {
          aliases?: string[]
          ativo?: boolean
          id?: string
          nome?: string
          ordem?: number
          slug?: string
        }
        Relationships: []
      }
      plans: {
        Row: {
          beneficios: string | null
          bonus: string | null
          canal: string | null
          categoria: string | null
          created_at: string
          ddd: string | null
          fidelizacao: string | null
          foco_oferta: string | null
          gb: string | null
          id: string
          ligacoes: string | null
          movimentacao: string | null
          nome: string
          offer_map_version_id: string | null
          pacote_internacional: string | null
          preco: number | null
          preco_gross_migra: number | null
          preco_nao_fidelizado: number | null
          preco_por_pessoa: number | null
          preco_portabilidade: number | null
          redes_sociais: string | null
          regiao: string | null
          roaming: string | null
          sms: string | null
          status: string
          uf: string | null
          versao: string | null
          vigencia_fim: string | null
          vigencia_inicio: string | null
        }
        Insert: {
          beneficios?: string | null
          bonus?: string | null
          canal?: string | null
          categoria?: string | null
          created_at?: string
          ddd?: string | null
          fidelizacao?: string | null
          foco_oferta?: string | null
          gb?: string | null
          id?: string
          ligacoes?: string | null
          movimentacao?: string | null
          nome: string
          offer_map_version_id?: string | null
          pacote_internacional?: string | null
          preco?: number | null
          preco_gross_migra?: number | null
          preco_nao_fidelizado?: number | null
          preco_por_pessoa?: number | null
          preco_portabilidade?: number | null
          redes_sociais?: string | null
          regiao?: string | null
          roaming?: string | null
          sms?: string | null
          status?: string
          uf?: string | null
          versao?: string | null
          vigencia_fim?: string | null
          vigencia_inicio?: string | null
        }
        Update: {
          beneficios?: string | null
          bonus?: string | null
          canal?: string | null
          categoria?: string | null
          created_at?: string
          ddd?: string | null
          fidelizacao?: string | null
          foco_oferta?: string | null
          gb?: string | null
          id?: string
          ligacoes?: string | null
          movimentacao?: string | null
          nome?: string
          offer_map_version_id?: string | null
          pacote_internacional?: string | null
          preco?: number | null
          preco_gross_migra?: number | null
          preco_nao_fidelizado?: number | null
          preco_por_pessoa?: number | null
          preco_portabilidade?: number | null
          redes_sociais?: string | null
          regiao?: string | null
          roaming?: string | null
          sms?: string | null
          status?: string
          uf?: string | null
          versao?: string | null
          vigencia_fim?: string | null
          vigencia_inicio?: string | null
        }
        Relationships: []
      }
      price_table_versions: {
        Row: {
          arquivo: string
          ativa: boolean
          created_at: string
          criado_por: string | null
          dados: Json
          data_inicio: string | null
          id: string
          resumo: Json
        }
        Insert: {
          arquivo: string
          ativa?: boolean
          created_at?: string
          criado_por?: string | null
          dados?: Json
          data_inicio?: string | null
          id?: string
          resumo?: Json
        }
        Update: {
          arquivo?: string
          ativa?: boolean
          created_at?: string
          criado_por?: string | null
          dados?: Json
          data_inicio?: string | null
          id?: string
          resumo?: Json
        }
        Relationships: []
      }
      profiles: {
        Row: {
          ativo: boolean
          created_at: string
          email: string | null
          id: string
          nome: string
          pin_failed_attempts: number
          pin_hash: string | null
          pin_length: number | null
          pin_locked_until: string | null
          store_id: string | null
          telefone: string | null
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          email?: string | null
          id: string
          nome?: string
          pin_failed_attempts?: number
          pin_hash?: string | null
          pin_length?: number | null
          pin_locked_until?: string | null
          store_id?: string | null
          telefone?: string | null
        }
        Update: {
          ativo?: boolean
          created_at?: string
          email?: string | null
          id?: string
          nome?: string
          pin_failed_attempts?: number
          pin_hash?: string | null
          pin_length?: number | null
          pin_locked_until?: string | null
          store_id?: string | null
          telefone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          ativo: boolean
          created_at: string
          id: string
          nome: string
          preco: number | null
          vigencia_fim: string | null
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: string
          nome: string
          preco?: number | null
          vigencia_fim?: string | null
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: string
          nome?: string
          preco?: number | null
          vigencia_fim?: string | null
        }
        Relationships: []
      }
      store_invites: {
        Row: {
          codigo: string
          created_at: string
          criado_por: string | null
          id: string
          store_id: string | null
          usado_em: string | null
        }
        Insert: {
          codigo: string
          created_at?: string
          criado_por?: string | null
          id?: string
          store_id?: string | null
          usado_em?: string | null
        }
        Update: {
          codigo?: string
          created_at?: string
          criado_por?: string | null
          id?: string
          store_id?: string | null
          usado_em?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "store_invites_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      stores: {
        Row: {
          ativa: boolean
          canal: string | null
          cidade: string | null
          codigo: string | null
          created_at: string
          ddd: string | null
          id: string
          nome: string
          regiao: string
          senha_hash: string | null
          uf: string
        }
        Insert: {
          ativa?: boolean
          canal?: string | null
          cidade?: string | null
          codigo?: string | null
          created_at?: string
          ddd?: string | null
          id?: string
          nome: string
          regiao?: string
          senha_hash?: string | null
          uf?: string
        }
        Update: {
          ativa?: boolean
          canal?: string | null
          cidade?: string | null
          codigo?: string | null
          created_at?: string
          ddd?: string | null
          id?: string
          nome?: string
          regiao?: string
          senha_hash?: string | null
          uf?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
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
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      is_gestao: { Args: { _user_id: string }; Returns: boolean }
      my_store_id: { Args: { _user_id: string }; Returns: string }
      set_pin: { Args: { _pin: string; _user_id: string }; Returns: undefined }
      set_store_password: {
        Args: { _senha: string; _store_id: string }
        Returns: undefined
      }
      verify_pin: { Args: { _pin: string; _user_id: string }; Returns: Json }
      verify_store_password: {
        Args: { _codigo: string; _senha: string }
        Returns: string
      }
    }
    Enums: {
      app_role: "consultor" | "gerente" | "administrador"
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
      app_role: ["consultor", "gerente", "administrador"],
    },
  },
} as const

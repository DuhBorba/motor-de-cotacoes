
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "adicionais": {
                  Row: {
                    "id": string,"nome": string,"preco_centavos": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id": string,"nome": string,"preco_centavos": number
                  }
                  Update: {
                    "id"?: string,"nome"?: string,"preco_centavos"?: number
                  }
                  Relationships: [
                    
                  ]
                },"adicional_conflitos": {
                  Row: {
                    "adicional_a": string,"adicional_b": string
                  }
                  ComputedFields: never
                  Insert: {
                    "adicional_a": string,"adicional_b": string
                  }
                  Update: {
                    "adicional_a"?: string,"adicional_b"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "adicional_conflitos_adicional_a_fkey"
      columns: ["adicional_a"]
isOneToOne: false
      referencedRelation: "adicionais"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "adicional_conflitos_adicional_b_fkey"
      columns: ["adicional_b"]
isOneToOne: false
      referencedRelation: "adicionais"
      referencedColumns: ["id"]
    }
                  ]
                },"base_regionais": {
                  Row: {
                    "base_id": string,"regional_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "base_id": string,"regional_id": string
                  }
                  Update: {
                    "base_id"?: string,"regional_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "base_regionais_base_id_fkey"
      columns: ["base_id"]
isOneToOne: false
      referencedRelation: "bases"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "base_regionais_regional_id_fkey"
      columns: ["regional_id"]
isOneToOne: false
      referencedRelation: "regionais"
      referencedColumns: ["id"]
    }
                  ]
                },"bases": {
                  Row: {
                    "id": string,"nome": string,"publico": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id": string,"nome": string,"publico"?: string
                  }
                  Update: {
                    "id"?: string,"nome"?: string,"publico"?: string
                  }
                  Relationships: [
                    
                  ]
                },"casos_conferencia": {
                  Row: {
                    "entrada": NonNullable<Json>,"esperado": NonNullable<Json>,"id": string,"regras": (string)[],"titulo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "entrada": NonNullable<Json>,"esperado": NonNullable<Json>,"id": string,"regras"?: (string)[],"titulo": string
                  }
                  Update: {
                    "entrada"?: NonNullable<Json>,"esperado"?: NonNullable<Json>,"id"?: string,"regras"?: (string)[],"titulo"?: string
                  }
                  Relationships: [
                    
                  ]
                },"categorias": {
                  Row: {
                    "desempate": number,"id": string,"nome": string,"tipo_veiculo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "desempate": number,"id": string,"nome": string,"tipo_veiculo": string
                  }
                  Update: {
                    "desempate"?: number,"id"?: string,"nome"?: string,"tipo_veiculo"?: string
                  }
                  Relationships: [
                    
                  ]
                },"cotacoes": {
                  Row: {
                    "categoria_id": string | null,"chave_envio": string,"criada_em": string,"data": string,"id": string,"mensalidade_centavos": number | null,"motivo": string | null,"negociacao_id": string,"numero": number,"plano_escolhido": string | null,"regional_id": string,"retrato": NonNullable<Json>,"status": string,"tabela_id": string,"token": string,"valida_ate": string,"vendedor_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "categoria_id"?: string | null,"chave_envio": string,"criada_em"?: string,"data": string,"id"?: string,"mensalidade_centavos"?: number | null,"motivo"?: string | null,"negociacao_id": string,"numero"?: never,"plano_escolhido"?: string | null,"regional_id": string,"retrato": NonNullable<Json>,"status": string,"tabela_id": string,"token"?: string,"valida_ate": string,"vendedor_id": string
                  }
                  Update: {
                    "categoria_id"?: string | null,"chave_envio"?: string,"criada_em"?: string,"data"?: string,"id"?: string,"mensalidade_centavos"?: number | null,"motivo"?: string | null,"negociacao_id"?: string,"numero"?: never,"plano_escolhido"?: string | null,"regional_id"?: string,"retrato"?: NonNullable<Json>,"status"?: string,"tabela_id"?: string,"token"?: string,"valida_ate"?: string,"vendedor_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "cotacoes_negociacao_id_fkey"
      columns: ["negociacao_id"]
isOneToOne: false
      referencedRelation: "negociacoes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cotacoes_vendedor_id_fkey"
      columns: ["vendedor_id"]
isOneToOne: false
      referencedRelation: "perfis"
      referencedColumns: ["id"]
    }
                  ]
                },"faixa_mensalidades": {
                  Row: {
                    "centavos": number,"faixa_id": number,"plano_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "centavos": number,"faixa_id": number,"plano_id": string
                  }
                  Update: {
                    "centavos"?: number,"faixa_id"?: number,"plano_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "faixa_mensalidades_faixa_id_fkey"
      columns: ["faixa_id"]
isOneToOne: false
      referencedRelation: "faixas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "faixa_mensalidades_plano_id_fkey"
      columns: ["plano_id"]
isOneToOne: false
      referencedRelation: "planos"
      referencedColumns: ["id"]
    }
                  ]
                },"faixas": {
                  Row: {
                    "adesao_centavos": number | null,"categoria_id": string,"cobra_rastreador": boolean,"fipe_ate_centavos": number,"fipe_de_centavos": number,"id": number,"participacao_bps": number | null,"participacao_centavos": number | null,"participacao_tipo": string,"tabela_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "adesao_centavos"?: number | null,"categoria_id": string,"cobra_rastreador"?: boolean,"fipe_ate_centavos": number,"fipe_de_centavos": number,"id"?: never,"participacao_bps"?: number | null,"participacao_centavos"?: number | null,"participacao_tipo": string,"tabela_id": string
                  }
                  Update: {
                    "adesao_centavos"?: number | null,"categoria_id"?: string,"cobra_rastreador"?: boolean,"fipe_ate_centavos"?: number,"fipe_de_centavos"?: number,"id"?: never,"participacao_bps"?: number | null,"participacao_centavos"?: number | null,"participacao_tipo"?: string,"tabela_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "faixas_categoria_id_fkey"
      columns: ["categoria_id"]
isOneToOne: false
      referencedRelation: "categorias"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "faixas_tabela_id_fkey"
      columns: ["tabela_id"]
isOneToOne: false
      referencedRelation: "tabelas_preco"
      referencedColumns: ["id"]
    }
                  ]
                },"limites_de_uso": {
                  Row: {
                    "chave": string,"janela_inicio": string,"total": number
                  }
                  ComputedFields: never
                  Insert: {
                    "chave": string,"janela_inicio"?: string,"total"?: number
                  }
                  Update: {
                    "chave"?: string,"janela_inicio"?: string,"total"?: number
                  }
                  Relationships: [
                    
                  ]
                },"lista_marcas": {
                  Row: {
                    "ano_minimo": number | null,"categoria_id": string,"familias": (string)[],"lista_id": string,"marca": string,"marca_norm": string,"versoes": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "ano_minimo"?: number | null,"categoria_id": string,"familias"?: (string)[],"lista_id": string,"marca": string,"marca_norm": string,"versoes"?: (string)[]
                  }
                  Update: {
                    "ano_minimo"?: number | null,"categoria_id"?: string,"familias"?: (string)[],"lista_id"?: string,"marca"?: string,"marca_norm"?: string,"versoes"?: (string)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "lista_marcas_categoria_id_fkey"
      columns: ["categoria_id"]
isOneToOne: false
      referencedRelation: "categorias"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lista_marcas_lista_id_fkey"
      columns: ["lista_id"]
isOneToOne: false
      referencedRelation: "listas_veiculos"
      referencedColumns: ["id"]
    }
                  ]
                },"listas_veiculos": {
                  Row: {
                    "id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id": string
                  }
                  Update: {
                    "id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"negociacao_eventos": {
                  Row: {
                    "autor_id": string | null,"criado_em": string,"id": number,"negociacao_id": string,"texto": string,"tipo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "autor_id"?: string | null,"criado_em"?: string,"id"?: never,"negociacao_id": string,"texto": string,"tipo": string
                  }
                  Update: {
                    "autor_id"?: string | null,"criado_em"?: string,"id"?: never,"negociacao_id"?: string,"texto"?: string,"tipo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "negociacao_eventos_autor_id_fkey"
      columns: ["autor_id"]
isOneToOne: false
      referencedRelation: "perfis"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "negociacao_eventos_negociacao_id_fkey"
      columns: ["negociacao_id"]
isOneToOne: false
      referencedRelation: "negociacoes"
      referencedColumns: ["id"]
    }
                  ]
                },"negociacoes": {
                  Row: {
                    "aceite_em": string | null,"ano_modelo": number | null,"atualizada_em": string,"cliente_celular": string,"cliente_email": string | null,"cliente_nome": string,"criada_em": string,"etapa": string,"etapa_desde": string,"id": string,"marca": string | null,"modelo": string | null,"motivo_perda": string | null,"origem": string,"placa": string | null,"tipo": string | null,"uf": string | null,"valor_fipe_centavos": number | null,"venda_adesao_centavos": number | null,"venda_cotacao_id": string | null,"venda_mensalidade_centavos": number | null,"venda_plano_id": string | null,"vendedor_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aceite_em"?: string | null,"ano_modelo"?: number | null,"atualizada_em"?: string,"cliente_celular": string,"cliente_email"?: string | null,"cliente_nome": string,"criada_em"?: string,"etapa"?: string,"etapa_desde"?: string,"id"?: string,"marca"?: string | null,"modelo"?: string | null,"motivo_perda"?: string | null,"origem"?: string,"placa"?: string | null,"tipo"?: string | null,"uf"?: string | null,"valor_fipe_centavos"?: number | null,"venda_adesao_centavos"?: number | null,"venda_cotacao_id"?: string | null,"venda_mensalidade_centavos"?: number | null,"venda_plano_id"?: string | null,"vendedor_id"?: string
                  }
                  Update: {
                    "aceite_em"?: string | null,"ano_modelo"?: number | null,"atualizada_em"?: string,"cliente_celular"?: string,"cliente_email"?: string | null,"cliente_nome"?: string,"criada_em"?: string,"etapa"?: string,"etapa_desde"?: string,"id"?: string,"marca"?: string | null,"modelo"?: string | null,"motivo_perda"?: string | null,"origem"?: string,"placa"?: string | null,"tipo"?: string | null,"uf"?: string | null,"valor_fipe_centavos"?: number | null,"venda_adesao_centavos"?: number | null,"venda_cotacao_id"?: string | null,"venda_mensalidade_centavos"?: number | null,"venda_plano_id"?: string | null,"vendedor_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "negociacoes_venda_cotacao_fk"
      columns: ["venda_cotacao_id"]
isOneToOne: false
      referencedRelation: "cotacoes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "negociacoes_vendedor_id_fkey"
      columns: ["vendedor_id"]
isOneToOne: false
      referencedRelation: "perfis"
      referencedColumns: ["id"]
    }
                  ]
                },"perfis": {
                  Row: {
                    "ativo": boolean,"base_id": string,"codigo_do_link": string,"criado_em": string,"email": string,"id": string,"nome": string,"papel": string,"whatsapp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "ativo"?: boolean,"base_id": string,"codigo_do_link"?: string,"criado_em"?: string,"email": string,"id": string,"nome": string,"papel"?: string,"whatsapp"?: string | null
                  }
                  Update: {
                    "ativo"?: boolean,"base_id"?: string,"codigo_do_link"?: string,"criado_em"?: string,"email"?: string,"id"?: string,"nome"?: string,"papel"?: string,"whatsapp"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "perfis_base_id_fkey"
      columns: ["base_id"]
isOneToOne: false
      referencedRelation: "bases"
      referencedColumns: ["id"]
    }
                  ]
                },"plano_adicionais": {
                  Row: {
                    "adicional_id": string,"plano_id": string,"posicao": number,"preco_centavos": number,"regional_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "adicional_id": string,"plano_id": string,"posicao": number,"preco_centavos": number,"regional_id": string
                  }
                  Update: {
                    "adicional_id"?: string,"plano_id"?: string,"posicao"?: number,"preco_centavos"?: number,"regional_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plano_adicionais_adicional_id_fkey"
      columns: ["adicional_id"]
isOneToOne: false
      referencedRelation: "adicionais"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plano_adicionais_plano_id_fkey"
      columns: ["plano_id"]
isOneToOne: false
      referencedRelation: "planos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plano_adicionais_regional_id_fkey"
      columns: ["regional_id"]
isOneToOne: false
      referencedRelation: "regionais"
      referencedColumns: ["id"]
    }
                  ]
                },"plano_regionais": {
                  Row: {
                    "plano_id": string,"regional_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "plano_id": string,"regional_id": string
                  }
                  Update: {
                    "plano_id"?: string,"regional_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plano_regionais_plano_id_fkey"
      columns: ["plano_id"]
isOneToOne: false
      referencedRelation: "planos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plano_regionais_regional_id_fkey"
      columns: ["regional_id"]
isOneToOne: false
      referencedRelation: "regionais"
      referencedColumns: ["id"]
    }
                  ]
                },"plano_servicos": {
                  Row: {
                    "detalhe": string | null,"plano_id": string,"posicao": number,"regional_id": string,"servico_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "detalhe"?: string | null,"plano_id": string,"posicao": number,"regional_id": string,"servico_id": string
                  }
                  Update: {
                    "detalhe"?: string | null,"plano_id"?: string,"posicao"?: number,"regional_id"?: string,"servico_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plano_servicos_plano_id_fkey"
      columns: ["plano_id"]
isOneToOne: false
      referencedRelation: "planos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plano_servicos_regional_id_fkey"
      columns: ["regional_id"]
isOneToOne: false
      referencedRelation: "regionais"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plano_servicos_servico_id_fkey"
      columns: ["servico_id"]
isOneToOne: false
      referencedRelation: "servicos"
      referencedColumns: ["id"]
    }
                  ]
                },"planos": {
                  Row: {
                    "descricao": string,"id": string,"nome": string,"ordem": number,"tipo_veiculo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "descricao"?: string,"id": string,"nome": string,"ordem"?: number,"tipo_veiculo": string
                  }
                  Update: {
                    "descricao"?: string,"id"?: string,"nome"?: string,"ordem"?: number,"tipo_veiculo"?: string
                  }
                  Relationships: [
                    
                  ]
                },"proposta_visitas": {
                  Row: {
                    "cotacao_id": string,"primeira_em": string,"total": number,"ultima_em": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cotacao_id": string,"primeira_em"?: string,"total"?: number,"ultima_em"?: string
                  }
                  Update: {
                    "cotacao_id"?: string,"primeira_em"?: string,"total"?: number,"ultima_em"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "proposta_visitas_cotacao_id_fkey"
      columns: ["cotacao_id"]
isOneToOne: true
      referencedRelation: "cotacoes"
      referencedColumns: ["id"]
    }
                  ]
                },"regionais": {
                  Row: {
                    "id": string,"nome": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id": string,"nome": string
                  }
                  Update: {
                    "id"?: string,"nome"?: string
                  }
                  Relationships: [
                    
                  ]
                },"regional_ufs": {
                  Row: {
                    "regional_id": string,"uf": string
                  }
                  ComputedFields: never
                  Insert: {
                    "regional_id": string,"uf": string
                  }
                  Update: {
                    "regional_id"?: string,"uf"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "regional_ufs_regional_id_fkey"
      columns: ["regional_id"]
isOneToOne: false
      referencedRelation: "regionais"
      referencedColumns: ["id"]
    }
                  ]
                },"servicos": {
                  Row: {
                    "descricao": string | null,"id": string,"nome": string,"tipo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "descricao"?: string | null,"id": string,"nome": string,"tipo": string
                  }
                  Update: {
                    "descricao"?: string | null,"id"?: string,"nome"?: string,"tipo"?: string
                  }
                  Relationships: [
                    
                  ]
                },"tabelas_preco": {
                  Row: {
                    "adesao_padrao_centavos": number,"id": string,"lista_id": string,"nome": string,"regional_id": string,"vigente_ate": string | null,"vigente_de": string
                  }
                  ComputedFields: never
                  Insert: {
                    "adesao_padrao_centavos": number,"id": string,"lista_id": string,"nome": string,"regional_id": string,"vigente_ate"?: string | null,"vigente_de": string
                  }
                  Update: {
                    "adesao_padrao_centavos"?: number,"id"?: string,"lista_id"?: string,"nome"?: string,"regional_id"?: string,"vigente_ate"?: string | null,"vigente_de"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tabelas_preco_lista_id_fkey"
      columns: ["lista_id"]
isOneToOne: false
      referencedRelation: "listas_veiculos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tabelas_preco_regional_id_fkey"
      columns: ["regional_id"]
isOneToOne: false
      referencedRelation: "regionais"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "anotar_negociacao":
{ Args: { "p_negociacao": string,"p_texto": string }; Returns: undefined
                           },
"consumir_limite":
{ Args: { "p_chave": string,"p_janela_segundos": number,"p_maximo": number }; Returns: boolean
                           },
"duplicar_tabela":
{ Args: { "p_encerrar_origem": boolean,"p_id": string,"p_nome": string,"p_origem": string,"p_regional": string,"p_vigente_de": string }; Returns: undefined
                           },
"gravar_cotacao":
{ Args: { "p_autor": string,"p_chave_envio": string,"p_data": string,"p_negociacao": string,"p_retrato": Json }; Returns: {
              "id": string,"numero": number,"token": string
            }[]
                           },
"importar_catalogo":
{ Args: { "p": Json }; Returns: Json
                           },
"mover_negociacao":
{ Args: { "p_cotacao"?: string,"p_etapa": string,"p_motivo"?: string,"p_negociacao": string,"p_plano"?: string }; Returns: undefined
                           },
"painel_de_vendas":
{ Args: { "p_antes_ate": string,"p_antes_de": string,"p_ate": string,"p_base"?: string,"p_de": string,"p_origem"?: string,"p_tipo"?: string,"p_vendedor"?: string }; Returns: Json
                           },
"receber_do_site":
{ Args: { "p_codigo": string,"p_contato": Json,"p_id": string,"p_veiculo"?: Json }; Returns: {
              "negociacao": string,"vendedor": string
            }[]
                           },
"registrar_visita":
{ Args: { "p_token": string }; Returns: undefined
                           },
"resumo_do_inicio":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"salvar_adicional":
{ Args: { "p_aplicar_nos_planos": boolean,"p_conflitos": (string)[],"p_id": string,"p_nome": string,"p_preco_centavos": number }; Returns: undefined
                           },
"salvar_base":
{ Args: { "p_id": string,"p_nome": string,"p_publico": string,"p_regionais": (string)[] }; Returns: undefined
                           },
"salvar_composicao":
{ Args: { "p_adicionais": Json,"p_plano": string,"p_regionais": (string)[],"p_servicos": Json }; Returns: undefined
                           },
"salvar_faixas":
{ Args: { "p_categoria": string,"p_faixas": Json,"p_tabela": string }; Returns: undefined
                           },
"salvar_plano":
{ Args: { "p_descricao": string,"p_id": string,"p_nome": string,"p_ordem": number,"p_regionais": (string)[],"p_tipo_veiculo": string }; Returns: undefined
                           },
"salvar_regional":
{ Args: { "p_id": string,"p_nome": string,"p_ufs": (string)[] }; Returns: undefined
                           },
"salvar_tabela":
{ Args: { "p_adesao_padrao_centavos": number,"p_id": string,"p_nome": string,"p_vigente_ate": string,"p_vigente_de": string }; Returns: undefined
                           },
"vitrine_do_site":
{ Args: Record<PropertyKey, never>; Returns: Json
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

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const

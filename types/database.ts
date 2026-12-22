// Generado con `supabase gen types typescript` contra el proyecto real.
// No editar a mano: regenerar tras cada migración.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

/** Una fila de `encuentros_visibles` (y la base de `ficha_encuentro`). */
export type EncuentroFila = {
  id: string
  titulo: string
  descripcion: string | null
  empieza_en: string
  duracion_min: number
  modalidad: 'presencial' | 'online'
  plazas: number | null
  apuntados: number
  me_apunte: boolean
  organizacion_id: string
  organizacion: string
  slug: string | null
  grupo_id: string | null
  grupo: string | null
  soy_dueno: boolean
  cancelado: boolean
}

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '14.15'
  }
  public: {
    Tables: {
      organizaciones: {
        Row: {
          profile_id: string
          nombre: string
          verificada_en: string | null
          estado: string
          slug: string | null
          nombre_legal: string | null
          cif: string | null
          web: string | null
          email_contacto: string | null
          descripcion: string | null
          solicitada_en: string
          logo_url: string | null
          provincia: string | null
          modalidad: string | null
          busca_voluntarios: boolean
          url_colabora: string | null
          respuesta: string | null
          publicacion_fijada: string | null
        }
        Insert: { profile_id: string; nombre: string; verificada_en?: string | null; estado?: string; slug?: string | null }
        Update: { nombre?: string; estado?: string }
        Relationships: [
          { foreignKeyName: 'organizaciones_profile_id_fkey'; columns: ['profile_id']; isOneToOne: true; referencedRelation: 'profiles'; referencedColumns: ['id'] },
        ]
      }
      asociacion_seguidores: {
        Row: { organizacion_id: string; profile_id: string; creado_en: string }
        Insert: { organizacion_id: string; profile_id: string; creado_en?: string }
        Update: Record<string, never>
        Relationships: [
          { foreignKeyName: 'asociacion_seguidores_organizacion_id_fkey'; columns: ['organizacion_id']; isOneToOne: false; referencedRelation: 'organizaciones'; referencedColumns: ['profile_id'] },
          { foreignKeyName: 'asociacion_seguidores_profile_id_fkey'; columns: ['profile_id']; isOneToOne: false; referencedRelation: 'profiles'; referencedColumns: ['id'] },
        ]
      }
      organizacion_respuestas: {
        Row: { organizacion_id: string; orden: number; texto: string }
        Insert: { organizacion_id: string; orden: number; texto: string }
        Update: Record<string, never>
        Relationships: [
          { foreignKeyName: 'organizacion_respuestas_organizacion_id_fkey'; columns: ['organizacion_id']; isOneToOne: false; referencedRelation: 'organizaciones'; referencedColumns: ['profile_id'] },
        ]
      }
      organizacion_temas: {
        Row: { organizacion_id: string; hashtag_id: string }
        Insert: { organizacion_id: string; hashtag_id: string }
        Update: Record<string, never>
        Relationships: [
          { foreignKeyName: 'organizacion_temas_organizacion_id_fkey'; columns: ['organizacion_id']; isOneToOne: false; referencedRelation: 'organizaciones'; referencedColumns: ['profile_id'] },
          { foreignKeyName: 'organizacion_temas_hashtag_id_fkey'; columns: ['hashtag_id']; isOneToOne: false; referencedRelation: 'hashtags'; referencedColumns: ['id'] },
        ]
      }
      grupos: {
        Row: {
          id: string
          organizacion_id: string
          hashtag_id: string
          nombre: string
          descripcion: string | null
          abierto: boolean
          solicitud: boolean
          aviso: string | null
          aviso_en: string | null
          aviso_correo_en: string | null
          bienvenida: string | null
          creado_en: string
          archivado_en: string | null
        }
        Insert: { organizacion_id: string; hashtag_id: string; nombre: string; descripcion?: string | null; abierto?: boolean }
        Update: { nombre?: string; descripcion?: string | null; abierto?: boolean; archivado_en?: string | null }
        Relationships: [
          { foreignKeyName: 'grupos_organizacion_id_fkey'; columns: ['organizacion_id']; isOneToOne: false; referencedRelation: 'organizaciones'; referencedColumns: ['profile_id'] },
          { foreignKeyName: 'grupos_hashtag_id_fkey'; columns: ['hashtag_id']; isOneToOne: false; referencedRelation: 'hashtags'; referencedColumns: ['id'] },
        ]
      }
      grupo_miembros: {
        Row: {
          grupo_id: string
          profile_id: string
          unido_en: string
          consentimiento_en: string
          leido_hasta: string
          expulsado_en: string | null
        }
        Insert: { grupo_id: string; profile_id: string; consentimiento_en: string }
        Update: { leido_hasta?: string; expulsado_en?: string | null }
        Relationships: [
          { foreignKeyName: 'grupo_miembros_grupo_id_fkey'; columns: ['grupo_id']; isOneToOne: false; referencedRelation: 'grupos'; referencedColumns: ['id'] },
          { foreignKeyName: 'grupo_miembros_profile_id_fkey'; columns: ['profile_id']; isOneToOne: false; referencedRelation: 'profiles'; referencedColumns: ['id'] },
        ]
      }
      grupo_mensajes: {
        Row: { id: number; grupo_id: string; autor_id: string; contenido: string; creado_en: string; oculto_en: string | null }
        Insert: { grupo_id: string; autor_id: string; contenido: string }
        Update: { oculto_en?: string | null }
        Relationships: [
          { foreignKeyName: 'grupo_mensajes_grupo_id_fkey'; columns: ['grupo_id']; isOneToOne: false; referencedRelation: 'grupos'; referencedColumns: ['id'] },
          { foreignKeyName: 'grupo_mensajes_autor_id_fkey'; columns: ['autor_id']; isOneToOne: false; referencedRelation: 'profiles'; referencedColumns: ['id'] },
        ]
      }
      grupo_materiales: {
        Row: {
          id: string
          grupo_id: string
          autor_id: string | null
          titulo: string
          url: string | null
          archivo_path: string | null
          archivo_nombre: string | null
          estado: 'pendiente' | 'publicado'
          creado_en: string
          revisado_en: string | null
        }
        Insert: {
          grupo_id: string
          autor_id: string
          titulo: string
          url?: string | null
          archivo_path?: string | null
          archivo_nombre?: string | null
        }
        Update: { estado?: 'pendiente' | 'publicado' }
        Relationships: [
          { foreignKeyName: 'grupo_materiales_grupo_id_fkey'; columns: ['grupo_id']; isOneToOne: false; referencedRelation: 'grupos'; referencedColumns: ['id'] },
          { foreignKeyName: 'grupo_materiales_autor_id_fkey'; columns: ['autor_id']; isOneToOne: false; referencedRelation: 'profiles'; referencedColumns: ['id'] },
        ]
      }
      mensajes_equipo: {
        Row: { id: number; usuario_id: string; del_equipo: boolean; contenido: string; creado_en: string; leido_en: string | null; automatico: boolean }
        Insert: { usuario_id: string; del_equipo: boolean; contenido: string; creado_en?: string; leido_en?: string | null; automatico?: boolean }
        Update: { leido_en?: string | null }
        Relationships: []
      }
      alta_pasos: {
        Row: { user_id: string; paso: number; actualizado_en: string }
        Insert: { user_id: string; paso: number }
        Update: { paso?: number }
        Relationships: []
      }
      guia_votos: {
        Row: { id: number; hospital_id: string | null; hashtag_id: string; util: boolean; creado_en: string }
        Insert: { hospital_id?: string | null; hashtag_id: string; util: boolean }
        Update: { util?: boolean }
        Relationships: [
          { foreignKeyName: 'guia_votos_hospital_id_fkey'; columns: ['hospital_id']; isOneToOne: false; referencedRelation: 'hospitals'; referencedColumns: ['id'] },
          { foreignKeyName: 'guia_votos_hashtag_id_fkey'; columns: ['hashtag_id']; isOneToOne: false; referencedRelation: 'hashtags'; referencedColumns: ['id'] },
        ]
      }
      push_suscripciones: {
        Row: { id: string; profile_id: string; endpoint: string; p256dh: string; auth: string; creado_en: string }
        Insert: { profile_id: string; endpoint: string; p256dh: string; auth: string }
        Update: { endpoint?: string }
        Relationships: []
      }
      avisos_tema: {
        Row: {
          profile_id: string
          hashtag_id: string
          creado_en: string
          avisado_en: string | null
        }
        Insert: {
          profile_id: string
          hashtag_id: string
        }
        Update: {
          profile_id?: string
          hashtag_id?: string
        }
        Relationships: []
      }
      blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
          id: string
        }
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
          id?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
          id?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          description: string | null
          emoji: string
          id: string
          name: string
          parent_id: string | null
          slug: string
          sort_order: number
        }
        Insert: {
          description?: string | null
          emoji: string
          id?: string
          name: string
          parent_id?: string | null
          slug: string
          sort_order?: number
        }
        Update: {
          description?: string | null
          emoji?: string
          id?: string
          name?: string
          parent_id?: string | null
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      connections: {
        Row: {
          abre_voluntario: boolean
          category_id: string | null
          created_at: string
          id: string
          initial_message: string | null
          seeker_id: string
          seeker_last_read_at: string | null
          status: string
          updated_at: string
          volunteer_id: string
          volunteer_last_read_at: string | null
        }
        Insert: {
          abre_voluntario?: boolean
          category_id?: string | null
          created_at?: string
          id?: string
          initial_message?: string | null
          seeker_id: string
          seeker_last_read_at?: string | null
          status?: string
          updated_at?: string
          volunteer_id: string
          volunteer_last_read_at?: string | null
        }
        Update: {
          abre_voluntario?: boolean
          category_id?: string | null
          created_at?: string
          id?: string
          initial_message?: string | null
          seeker_id?: string
          seeker_last_read_at?: string | null
          status?: string
          updated_at?: string
          volunteer_id?: string
          volunteer_last_read_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'connections_category_id_fkey'
            columns: ['category_id']
            isOneToOne: false
            referencedRelation: 'categories'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'connections_seeker_id_fkey'
            columns: ['seeker_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'connections_volunteer_id_fkey'
            columns: ['volunteer_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      digest_tokens: {
        Row: { profile_id: string; token: string }
        Insert: { profile_id: string; token?: string }
        Update: { profile_id?: string; token?: string }
        Relationships: []
      }
      email_queue: {
        Row: {
          created_at: string
          error_message: string | null
          from_email: string
          html_body: string
          id: string
          max_retries: number
          next_retry_at: string
          recipient_email: string
          retry_count: number
          status: string
          subject: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          from_email?: string
          html_body: string
          id?: string
          max_retries?: number
          next_retry_at?: string
          recipient_email: string
          retry_count?: number
          status?: string
          subject: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          from_email?: string
          html_body?: string
          id?: string
          max_retries?: number
          next_retry_at?: string
          recipient_email?: string
          retry_count?: number
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: []
      }
      feedback: {
        Row: {
          content: string
          created_at: string | null
          id: string
          profile_id: string | null
        }
        Insert: {
          content: string
          created_at?: string | null
          id?: string
          profile_id?: string | null
        }
        Update: {
          content?: string
          created_at?: string | null
          id?: string
          profile_id?: string | null
        }
        Relationships: []
      }
      hashtag_suggestions: {
        Row: {
          created_at: string | null
          id: string
          profile_id: string | null
          suggestion: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          profile_id?: string | null
          suggestion: string
        }
        Update: {
          created_at?: string | null
          id?: string
          profile_id?: string | null
          suggestion?: string
        }
        Relationships: []
      }
      hashtags: {
        Row: {
          created_at: string | null
          id: string
          label: string
          slug: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          label: string
          slug: string
        }
        Update: {
          created_at?: string | null
          id?: string
          label?: string
          slug?: string
        }
        Relationships: []
      }
      guia_preguntas: {
        Row: {
          id: string
          hashtag_id: string | null
          orden: number
          enunciado: string
          ayuda: string | null
          activa: boolean
        }
        Insert: {
          id?: string
          hashtag_id?: string | null
          orden: number
          enunciado: string
          ayuda?: string | null
          activa?: boolean
        }
        Update: {
          id?: string
          hashtag_id?: string | null
          orden?: number
          enunciado?: string
          ayuda?: string | null
          activa?: boolean
        }
        Relationships: [
          {
            foreignKeyName: 'guia_preguntas_hashtag_id_fkey'
            columns: ['hashtag_id']
            isOneToOne: false
            referencedRelation: 'hashtags'
            referencedColumns: ['id']
          },
        ]
      }
      // Se escribe por `aportar_a_tema` y se lee por `guias_publicas`: ni anon
      // ni authenticated tienen permisos sobre esta tabla. El hospital es
      // opcional: lo escrito antes de las guías generales lo conserva.
      guia_respuestas: {
        Row: {
          id: string
          hospital_id: string | null
          hashtag_id: string
          pregunta_id: string
          contenido: string
          autor_id: string | null
          creada_en: string
          revisada_en: string
          oculta: boolean
          oculta_motivo: string | null
          mostrar_alias: boolean
        }
        Insert: {
          id?: string
          hospital_id?: string | null
          hashtag_id: string
          pregunta_id: string
          contenido: string
          autor_id?: string | null
          creada_en?: string
          revisada_en?: string
          oculta?: boolean
          oculta_motivo?: string | null
          mostrar_alias?: boolean
        }
        Update: {
          id?: string
          hospital_id?: string | null
          hashtag_id?: string
          pregunta_id?: string
          contenido?: string
          autor_id?: string | null
          creada_en?: string
          revisada_en?: string
          oculta?: boolean
          oculta_motivo?: string | null
          mostrar_alias?: boolean
        }
        Relationships: []
      }
      hospitals: {
        Row: {
          city: string
          country: string
          id: string
          lat: number | null
          lng: number | null
          name: string
          region: string | null
          slug: string
        }
        Insert: {
          city: string
          country?: string
          id?: string
          lat?: number | null
          lng?: number | null
          name: string
          region?: string | null
        }
        Update: {
          city?: string
          country?: string
          id?: string
          lat?: number | null
          lng?: number | null
          name?: string
          region?: string | null
        }
        Relationships: []
      }
      messages: {
        Row: {
          connection_id: string
          content: string
          created_at: string
          id: string
          sender_id: string
        }
        Insert: {
          connection_id: string
          content: string
          created_at?: string
          id?: string
          sender_id: string
        }
        Update: {
          connection_id?: string
          content?: string
          created_at?: string
          id?: string
          sender_id?: string
        }
        Relationships: []
      }
      post_hashtags: {
        Row: {
          hashtag_id: string
          post_id: string
        }
        Insert: {
          hashtag_id: string
          post_id: string
        }
        Update: {
          hashtag_id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'post_hashtags_hashtag_id_fkey'
            columns: ['hashtag_id']
            isOneToOne: false
            referencedRelation: 'hashtags'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'post_hashtags_post_id_fkey'
            columns: ['post_id']
            isOneToOne: false
            referencedRelation: 'posts'
            referencedColumns: ['id']
          },
        ]
      }
      post_reactions: {
        Row: {
          post_id: string
          profile_id: string
        }
        Insert: {
          post_id: string
          profile_id: string
        }
        Update: {
          post_id?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'post_reactions_post_id_fkey'
            columns: ['post_id']
            isOneToOne: false
            referencedRelation: 'posts'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'post_reactions_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      posts: {
        Row: {
          author_id: string
          content: string
          created_at: string | null
          id: string
          imagen_url: string | null
        }
        Insert: {
          author_id: string
          content: string
          created_at?: string | null
          id?: string
          imagen_url?: string | null
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'posts_author_id_fkey'
            columns: ['author_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      profile_categories: {
        Row: {
          category_id: string
          created_at: string
          detail: string | null
          id: string
          profile_id: string
        }
        Insert: {
          category_id: string
          created_at?: string
          detail?: string | null
          id?: string
          profile_id: string
        }
        Update: {
          category_id?: string
          created_at?: string
          detail?: string | null
          id?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'profile_categories_category_id_fkey'
            columns: ['category_id']
            isOneToOne: false
            referencedRelation: 'categories'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'profile_categories_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      profile_hashtags: {
        Row: {
          hashtag_id: string
          profile_id: string
          // De qué lado está esa persona en ESE tema. Ver lib/lados.ts. Un
          // trigger lo rellena con el papel de la cuenta si no se manda.
          role: 'seeker' | 'volunteer'
        }
        Insert: {
          hashtag_id: string
          profile_id: string
          role?: 'seeker' | 'volunteer'
        }
        Update: {
          hashtag_id?: string
          profile_id?: string
          role?: 'seeker' | 'volunteer'
        }
        Relationships: [
          {
            foreignKeyName: 'profile_hashtags_hashtag_id_fkey'
            columns: ['hashtag_id']
            isOneToOne: false
            referencedRelation: 'hashtags'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'profile_hashtags_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      profiles: {
        Row: {
          alias: string
          avatar_url: string | null
          bio: string | null
          city: string | null
          consentimiento_en: string | null
          consentimiento_version: string | null
          consentimiento_salud_en: string | null
          consentimiento_salud_version: string | null
          edad_comprobada_en: string | null
          guia_voluntario_leida_en: string | null
          country: string
          created_at: string
          display_name: string | null
          email_notifications_enabled: boolean
          digest_enabled: boolean
          last_digest_at: string | null
          deleted_at: string | null
          hospital_id: string | null
          id: string
          is_active: boolean
          region: string | null
          role: string
          stage: string | null
          support_modes: string[]
        }
        Insert: {
          alias: string
          avatar_url?: string | null
          bio?: string | null
          city?: string | null
          consentimiento_en?: string | null
          consentimiento_version?: string | null
          consentimiento_salud_en?: string | null
          consentimiento_salud_version?: string | null
          edad_comprobada_en?: string | null
          country?: string
          created_at?: string
          display_name?: string | null
          digest_enabled?: boolean
          last_digest_at?: string | null
          deleted_at?: string | null
          email_notifications_enabled?: boolean
          hospital_id?: string | null
          id: string
          is_active?: boolean
          region?: string | null
          role: string
          stage?: string | null
          support_modes?: string[]
        }
        Update: {
          alias?: string
          avatar_url?: string | null
          bio?: string | null
          city?: string | null
          consentimiento_en?: string | null
          consentimiento_version?: string | null
          consentimiento_salud_en?: string | null
          consentimiento_salud_version?: string | null
          edad_comprobada_en?: string | null
          country?: string
          created_at?: string
          display_name?: string | null
          digest_enabled?: boolean
          last_digest_at?: string | null
          deleted_at?: string | null
          email_notifications_enabled?: boolean
          hospital_id?: string | null
          id?: string
          is_active?: boolean
          region?: string | null
          role?: string
          stage?: string | null
          support_modes?: string[]
        }
        Relationships: []
      }
      rate_limits: {
        Row: {
          action: string
          count: number
          id: string
          user_id: string
          window_start: string
        }
        Insert: {
          action: string
          count?: number
          id?: string
          user_id: string
          window_start?: string
        }
        Update: {
          action?: string
          count?: number
          id?: string
          user_id?: string
          window_start?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          connection_id: string | null
          created_at: string | null
          description: string | null
          id: string
          reason: string
          reported_id: string | null
          reporter_id: string | null
          resolved: boolean
          grupo_mensaje_id: number | null
        }
        Insert: {
          connection_id?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          reason: string
          reported_id?: string | null
          reporter_id?: string | null
          resolved?: boolean
          grupo_mensaje_id?: number | null
        }
        Update: {
          connection_id?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          reason?: string
          reported_id?: string | null
          reporter_id?: string | null
          resolved?: boolean
        }
        Relationships: [
          {
            foreignKeyName: 'reports_connection_id_fkey'
            columns: ['connection_id']
            isOneToOne: false
            referencedRelation: 'connections'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reports_reported_id_fkey'
            columns: ['reported_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reports_reporter_id_fkey'
            columns: ['reporter_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: {
      asociaciones_publicas: {
        Row: {
          slug: string
          nombre: string
          nombre_legal: string | null
          cif: string | null
          web: string | null
          email_contacto: string | null
          descripcion: string | null
          verificada_en: string | null
          temas: Json
          grupos: Json
          recursos: Json
          encuentros: Json
          logo_url: string | null
          provincia: string | null
          modalidad: string | null
          seguidores: number
          busca_voluntarios: boolean
          url_colabora: string | null
          respuesta: string | null
          fijada: Json | null
          respuesta_calculada: string | null
        }
        Relationships: []
      }
      // Las guías se leen SOLO por vista, nunca por `guia_respuestas`: la vista
      // decide qué sale del autor (alias e id solo si la cuenta sigue activa).
      guias_publicas: {
        Row: {
          id: string
          hospital_slug: string | null
          hospital: string | null
          ciudad: string | null
          tema_slug: string
          tema: string
          pregunta_id: string
          orden: number
          enunciado: string
          ayuda: string | null
          contenido: string
          revisada_en: string
          autor_rol: string | null
          autor_alias: string | null
          autor_id: string | null
        }
        Relationships: []
      }
      // Una fila por tema con algo escrito.
      guias_temas: {
        Row: {
          tema_slug: string
          tema: string
          aportaciones: number
          ultima: string
        }
        Relationships: []
      }
    }
    Functions: {
      blocked_user_ids: {
        Args: Record<string, never>
        Returns: { user_id: string }[]
      }
      check_rate_limit: {
        Args: { p_action: string; p_max: number }
        Returns: { allowed: boolean; remaining: number }[]
      }
      eliminar_mi_cuenta: { Args: Record<string, never>; Returns: undefined }
      baja_resumen: { Args: { p_token: string }; Returns: boolean }
      resumen_estado: {
        Args: { p_token: string }
        Returns: { alias: string; activo: boolean }[]
      }
      get_pending_count: { Args: Record<string, never>; Returns: number }
      aportar_a_tema: {
        Args: { p_tema_slug: string; p_pregunta_id: string; p_contenido: string }
        Returns: string
      }
      editar_aportacion: {
        Args: { p_id: string; p_contenido: string }
        Returns: undefined
      }
      es_miembro_grupo: { Args: { p_grupo: string }; Returns: boolean }
      crear_grupo: {
        Args: {
          p_organizacion: string
          p_hashtag: string
          p_nombre: string
          p_descripcion: string | null
          p_abierto: boolean
          p_solicitud?: boolean
          p_bienvenida?: string | null
        }
        Returns: string
      }
      ajustes_grupo: { Args: { p_grupo: string; p_abierto: boolean; p_solicitud: boolean; p_bienvenida: string | null }; Returns: undefined }
      solicitar_entrada_grupo: { Args: { p_grupo: string }; Returns: undefined }
      retirar_solicitud_grupo: { Args: { p_grupo: string }; Returns: undefined }
      solicitudes_de_grupo: { Args: { p_grupo: string }; Returns: { profile_id: string; alias: string; creada_en: string }[] }
      responder_solicitud_grupo: { Args: { p_grupo: string; p_perfil: string; p_aceptar: boolean }; Returns: undefined }
      fijar_aviso_grupo: { Args: { p_grupo: string; p_texto: string | null; p_correo: boolean }; Returns: number }
      avisar_riesgo_grupo: { Args: { p_mensaje: number }; Returns: undefined }
      crear_encuesta_grupo: { Args: { p_grupo: string; p_pregunta: string; p_opciones: string[] }; Returns: string }
      votar_encuesta: { Args: { p_encuesta: string; p_opcion: number }; Returns: undefined }
      cerrar_encuesta: { Args: { p_encuesta: string }; Returns: undefined }
      encuestas_de_grupo: {
        Args: { p_grupo: string }
        Returns: { id: string; pregunta: string; opciones: string[]; votos: number[]; total: number; mi_voto: number | null; cerrada: boolean; creada_en: string }[]
      }
      crear_encuentro: {
        Args: {
          p_organizacion: string
          p_grupo: string | null
          p_titulo: string
          p_descripcion: string | null
          p_empieza: string
          p_duracion: number
          p_modalidad: string
          p_lugar: string
          p_plazas: number | null
        }
        Returns: string
      }
      cancelar_encuentro: { Args: { p_encuentro: string }; Returns: undefined }
      apuntarse_encuentro: { Args: { p_encuentro: string }; Returns: undefined }
      desapuntarse_encuentro: { Args: { p_encuentro: string }; Returns: undefined }
      encuentros_visibles: { Args: Record<string, never>; Returns: EncuentroFila[] }
      ficha_encuentro: { Args: { p_encuentro: string }; Returns: (EncuentroFila & { lugar: string | null; asistentes: string[] | null })[] }
      guardar_recursos: { Args: { p_recursos: Json }; Returns: undefined }
      informe_asociacion: { Args: { p_org: string; p_desde: string; p_hasta: string }; Returns: Json }
      es_de_organizacion: { Args: { p_org: string }; Returns: boolean }
      solicitar_alta_asociacion: {
        Args: {
          p_nombre: string
          p_nombre_legal: string
          p_cif?: string | null
          p_web: string | null
          p_email: string
          p_descripcion: string | null
          p_temas: string[]
          p_slug: string
          p_version: string
        }
        Returns: string
      }
      actualizar_asociacion: {
        Args: {
          p_web: string | null
          p_email: string
          p_descripcion: string | null
          p_temas: string[]
          p_provincia?: string | null
          p_modalidad?: string | null
        }
        Returns: undefined
      }
      he_escrito_guia: { Args: Record<string, never>; Returns: boolean }
      poner_logo_asociacion: { Args: { p_url: string | null }; Returns: undefined }
      actualizar_asociacion_extra: {
        Args: { p_busca_voluntarios: boolean; p_url_colabora: string | null; p_respuesta: string | null }
        Returns: undefined
      }
      fijar_publicacion: { Args: { p_post: string | null }; Returns: undefined }
      contar_visita_asociacion: { Args: { p_slug: string; p_tipo: string }; Returns: undefined }
      cifras_ficha: { Args: { p_desde: string; p_hasta: string }; Returns: Json }
      guardar_respuestas: { Args: { p_textos: string[] }; Returns: undefined }
      apuntarse_espera: { Args: { p_encuentro: string }; Returns: undefined }
      salir_espera: { Args: { p_encuentro: string }; Returns: undefined }
      mi_puesto_espera: { Args: { p_encuentro: string }; Returns: number | null }
      revisar_asociacion: { Args: { p_org: string; p_aprobar: boolean }; Returns: undefined }
      actualizar_grupo: {
        Args: { p_grupo: string; p_nombre: string; p_descripcion: string | null; p_abierto: boolean }
        Returns: undefined
      }
      codigo_invitacion_grupo: { Args: { p_grupo: string }; Returns: string }
      expulsar_de_grupo: { Args: { p_grupo: string; p_perfil: string }; Returns: undefined }
      ocultar_mensaje_grupo: { Args: { p_mensaje: number; p_ocultar: boolean }; Returns: undefined }
      revisar_material_grupo: { Args: { p_material: string; p_publicar: boolean }; Returns: string | null }
      borrar_material_grupo: { Args: { p_material: string }; Returns: string | null }
      reportes_de_mi_grupo: {
        Args: { p_grupo: string }
        Returns: { id: string; mensaje_id: number; reason: string; description: string | null; created_at: string }[]
      }
      unirse_a_grupo: { Args: { p_grupo: string; p_codigo?: string | null }; Returns: undefined }
      salir_de_grupo: { Args: { p_grupo: string }; Returns: undefined }
      marcar_grupo_leido: { Args: { p_grupo: string }; Returns: undefined }
      reportar_mensaje_grupo: {
        Args: { p_mensaje: number; p_motivo: string; p_descripcion?: string | null }
        Returns: undefined
      }
      grupos_visibles: {
        Args: Record<string, never>
        Returns: {
          id: string
          nombre: string
          descripcion: string | null
          abierto: boolean
          hashtag_id: string
          tema: string
          organizacion: string
          miembros: number
          solicitud: boolean
          soy_miembro: boolean
          soy_dueno: boolean
          pedida: boolean
          sin_leer: boolean
          ultimo_mensaje_en: string | null
        }[]
      }
      ficha_grupo: {
        Args: { p_grupo: string; p_codigo?: string | null }
        Returns: {
          id: string
          nombre: string
          descripcion: string | null
          abierto: boolean
          tema: string
          organizacion: string
          miembros: number
          invitacion_valida: boolean
          solicitud: boolean
          bienvenida: string | null
          pedida: boolean
          rechazada: boolean
        }[]
      }
      borrar_aportacion: {
        Args: { p_id: string }
        Returns: undefined
      }
      votar_guia_tema: {
        Args: { p_tema_slug: string; p_util: boolean }
        Returns: undefined
      }
      voluntarios_por_tema: {
        Args: Record<string, never>
        Returns: { slug: string; label: string; voluntarios: number }[]
      }
      marcar_guia_voluntario_leida: { Args: Record<string, never>; Returns: undefined }
      marcar_paso_alta: { Args: { p_paso: number }; Returns: undefined }
      marcar_equipo_leido: { Args: Record<string, never>; Returns: undefined }
      renovar_consentimiento: {
        Args: { p_version: string; p_mayor_de_edad: boolean }
        Returns: undefined
      }
      temas_con_actividad: {
        Args: Record<string, never>
        Returns: {
          id: string
          slug: string
          label: string
          personas: number
          companeros: number
          publicaciones: number
        }[]
      }
      crear_hashtag: {
        Args: { p_slug: string; p_label: string }
        Returns: { id: string; slug: string; label: string }[]
      }
      voluntarios_a_avisar: {
        Args: { p_dias?: number }
        Returns: { volunteer_id: string; esperando: number; etiquetas: string[] }[]
      }
      get_unread_count: { Args: { user_uuid: string }; Returns: number }
      is_blocked_with: { Args: { p_other: string }; Returns: boolean }
      mark_connection_read: {
        Args: { p_connection_id: string }
        Returns: undefined
      }
      purge_old_rate_limits: { Args: Record<string, never>; Returns: number }
      requeue_stuck_emails: { Args: Record<string, never>; Returns: number }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

// Alias de conveniencia
export type Profile = Database['public']['Tables']['profiles']['Row']
export type Hashtag = Database['public']['Tables']['hashtags']['Row']
export type ProfileHashtag = Database['public']['Tables']['profile_hashtags']['Row']
export type Category = Database['public']['Tables']['categories']['Row']
export type Connection = Database['public']['Tables']['connections']['Row']
export type Message = Database['public']['Tables']['messages']['Row']
export type Feedback = Database['public']['Tables']['feedback']['Row']
export type HashtagSuggestion = Database['public']['Tables']['hashtag_suggestions']['Row']
export type Report = Database['public']['Tables']['reports']['Row']
export type Block = Database['public']['Tables']['blocks']['Row']
export type EmailQueue = Database['public']['Tables']['email_queue']['Row']
export type RateLimit = Database['public']['Tables']['rate_limits']['Row']
export type Post = Database['public']['Tables']['posts']['Row']

// `status` y `role` son `text` en la BD; estos son los valores que usa la app.
export type ConnectionStatus = 'pending' | 'accepted' | 'rejected'
export type UserRole = 'seeker' | 'volunteer'

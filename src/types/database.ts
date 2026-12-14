
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "activity_events": {
                  Row: {
                    "actor_id": string,"created_at": string,"diary_log_id": string | null,"fragrance_id": string | null,"id": number,"list_id": string | null,"review_id": string | null,"target_user_id": string | null,"type": Database["public"]['Enums']["activity_type"],"user_fragrance_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id": string,"created_at"?: string,"diary_log_id"?: string | null,"fragrance_id"?: string | null,"id"?: never,"list_id"?: string | null,"review_id"?: string | null,"target_user_id"?: string | null,"type": Database["public"]['Enums']["activity_type"],"user_fragrance_id"?: string | null
                  }
                  Update: {
                    "actor_id"?: string,"created_at"?: string,"diary_log_id"?: string | null,"fragrance_id"?: string | null,"id"?: never,"list_id"?: string | null,"review_id"?: string | null,"target_user_id"?: string | null,"type"?: Database["public"]['Enums']["activity_type"],"user_fragrance_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_events_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_events_diary_log_id_fkey"
      columns: ["diary_log_id"]
isOneToOne: false
      referencedRelation: "diary_logs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_events_fragrance_id_fkey"
      columns: ["fragrance_id"]
isOneToOne: false
      referencedRelation: "fragrances"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_events_list_id_fkey"
      columns: ["list_id"]
isOneToOne: false
      referencedRelation: "lists"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_events_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_events_target_user_id_fkey"
      columns: ["target_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_events_user_fragrance_id_fkey"
      columns: ["user_fragrance_id"]
isOneToOne: false
      referencedRelation: "user_fragrances"
      referencedColumns: ["id"]
    }
                  ]
                },"app_settings": {
                  Row: {
                    "description": string | null,"key": string,"value": number
                  }
                  ComputedFields: never
                  Insert: {
                    "description"?: string | null,"key": string,"value": number
                  }
                  Update: {
                    "description"?: string | null,"key"?: string,"value"?: number
                  }
                  Relationships: [
                    
                  ]
                },"brand_lines": {
                  Row: {
                    "brand_id": string,"created_at": string,"id": string,"name": string,"slug": string,"tier": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brand_id": string,"created_at"?: string,"id"?: string,"name": string,"slug": string,"tier"?: string
                  }
                  Update: {
                    "brand_id"?: string,"created_at"?: string,"id"?: string,"name"?: string,"slug"?: string,"tier"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "brand_lines_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brand_stats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "brand_lines_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["id"]
    }
                  ]
                },"brands": {
                  Row: {
                    "country": string | null,"created_at": string,"description_en": string | null,"description_es": string | null,"founded_year": number | null,"id": string,"logo_dark_url": string | null,"logo_domain": string | null,"logo_source": string,"logo_updated_at": string | null,"logo_url": string | null,"name": string,"segment": string | null,"slug": string,"updated_at": string,"website_url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "country"?: string | null,"created_at"?: string,"description_en"?: string | null,"description_es"?: string | null,"founded_year"?: number | null,"id"?: string,"logo_dark_url"?: string | null,"logo_domain"?: string | null,"logo_source"?: string,"logo_updated_at"?: string | null,"logo_url"?: string | null,"name": string,"segment"?: string | null,"slug": string,"updated_at"?: string,"website_url"?: string | null
                  }
                  Update: {
                    "country"?: string | null,"created_at"?: string,"description_en"?: string | null,"description_es"?: string | null,"founded_year"?: number | null,"id"?: string,"logo_dark_url"?: string | null,"logo_domain"?: string | null,"logo_source"?: string,"logo_updated_at"?: string | null,"logo_url"?: string | null,"name"?: string,"segment"?: string | null,"slug"?: string,"updated_at"?: string,"website_url"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"demo_personas": {
                  Row: {
                    "active_from": string,"active_to": string,"archetype": string,"batch": string,"bias": number,"created_at": string,"disliked_accords": (string)[],"liked_accords": (string)[],"liked_brands": (string)[],"own_rate": number,"profile_id": string,"reach": number,"segments": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "active_from"?: string,"active_to"?: string,"archetype": string,"batch"?: string,"bias"?: number,"created_at"?: string,"disliked_accords"?: (string)[],"liked_accords"?: (string)[],"liked_brands"?: (string)[],"own_rate"?: number,"profile_id": string,"reach"?: number,"segments"?: (string)[]
                  }
                  Update: {
                    "active_from"?: string,"active_to"?: string,"archetype"?: string,"batch"?: string,"bias"?: number,"created_at"?: string,"disliked_accords"?: (string)[],"liked_accords"?: (string)[],"liked_brands"?: (string)[],"own_rate"?: number,"profile_id"?: string,"reach"?: number,"segments"?: (string)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "demo_personas_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"diary_logs": {
                  Row: {
                    "created_at": string,"feelings": (string)[],"fragrance_id": string,"id": string,"is_private": boolean,"note": string | null,"occasion": string | null,"rating": number | null,"tags": (string)[],"temperature_c": number | null,"updated_at": string,"user_id": string,"weather": string | null,"worn_at": string | null,"worn_on": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"feelings"?: (string)[],"fragrance_id": string,"id"?: string,"is_private"?: boolean,"note"?: string | null,"occasion"?: string | null,"rating"?: number | null,"tags"?: (string)[],"temperature_c"?: number | null,"updated_at"?: string,"user_id": string,"weather"?: string | null,"worn_at"?: string | null,"worn_on"?: string
                  }
                  Update: {
                    "created_at"?: string,"feelings"?: (string)[],"fragrance_id"?: string,"id"?: string,"is_private"?: boolean,"note"?: string | null,"occasion"?: string | null,"rating"?: number | null,"tags"?: (string)[],"temperature_c"?: number | null,"updated_at"?: string,"user_id"?: string,"weather"?: string | null,"worn_at"?: string | null,"worn_on"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "diary_logs_fragrance_id_fkey"
      columns: ["fragrance_id"]
isOneToOne: false
      referencedRelation: "fragrances"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "diary_logs_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"follows": {
                  Row: {
                    "created_at": string,"follower_id": string,"following_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"follower_id": string,"following_id": string
                  }
                  Update: {
                    "created_at"?: string,"follower_id"?: string,"following_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "follows_follower_id_fkey"
      columns: ["follower_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "follows_following_id_fkey"
      columns: ["following_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"fragrance_families": {
                  Row: {
                    "id": number,"name_en": string,"name_es": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: never,"name_en": string,"name_es": string,"slug": string
                  }
                  Update: {
                    "id"?: never,"name_en"?: string,"name_es"?: string,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"fragrance_likes": {
                  Row: {
                    "created_at": string,"fragrance_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"fragrance_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"fragrance_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "fragrance_likes_fragrance_id_fkey"
      columns: ["fragrance_id"]
isOneToOne: false
      referencedRelation: "fragrances"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fragrance_likes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"fragrance_notes": {
                  Row: {
                    "fragrance_id": string,"layer": Database["public"]['Enums']["note_layer"],"note_id": string,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "fragrance_id": string,"layer": Database["public"]['Enums']["note_layer"],"note_id": string,"position"?: number
                  }
                  Update: {
                    "fragrance_id"?: string,"layer"?: Database["public"]['Enums']["note_layer"],"note_id"?: string,"position"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "fragrance_notes_fragrance_id_fkey"
      columns: ["fragrance_id"]
isOneToOne: false
      referencedRelation: "fragrances"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fragrance_notes_note_id_fkey"
      columns: ["note_id"]
isOneToOne: false
      referencedRelation: "notes"
      referencedColumns: ["id"]
    }
                  ]
                },"fragrance_perfumers": {
                  Row: {
                    "fragrance_id": string,"perfumer_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "fragrance_id": string,"perfumer_id": string
                  }
                  Update: {
                    "fragrance_id"?: string,"perfumer_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "fragrance_perfumers_fragrance_id_fkey"
      columns: ["fragrance_id"]
isOneToOne: false
      referencedRelation: "fragrances"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fragrance_perfumers_perfumer_id_fkey"
      columns: ["perfumer_id"]
isOneToOne: false
      referencedRelation: "perfumers"
      referencedColumns: ["id"]
    }
                  ]
                },"fragrances": {
                  Row: {
                    "accords": (string)[],"brand_id": string,"brand_line_id": string | null,"concentration": Database["public"]['Enums']["fragrance_concentration"],"confidence": string | null,"created_at": string,"data_source": string | null,"demo_entry_count": number,"demo_rating_avg": number | null,"demo_rating_count": number,"demo_rating_sum": number,"description_en": string | null,"description_es": string | null,"diary_count": number,"discontinued": boolean | null,"family_id": number | null,"gender": string | null,"id": string,"image_credit": string | null,"image_url": string | null,"name": string,"parent_id": string | null,"rating_avg": number | null,"rating_count": number,"rating_dist": (number)[],"rating_sum": number,"release_year": number | null,"review_count": number,"search_text": string,"sizes_ml": (number)[],"slug": string,"source_candidate_url": string | null,"source_checked_at": string | null,"source_domain": string | null,"source_http_status": number | null,"source_kind": string | null,"source_note": string | null,"source_status": string | null,"source_url": string | null,"updated_at": string,"verified_on": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accords"?: (string)[],"brand_id": string,"brand_line_id"?: string | null,"concentration": Database["public"]['Enums']["fragrance_concentration"],"confidence"?: string | null,"created_at"?: string,"data_source"?: string | null,"demo_entry_count"?: number,"demo_rating_avg"?: number | null,"demo_rating_count"?: number,"demo_rating_sum"?: number,"description_en"?: string | null,"description_es"?: string | null,"diary_count"?: number,"discontinued"?: boolean | null,"family_id"?: number | null,"gender"?: string | null,"id"?: string,"image_credit"?: string | null,"image_url"?: string | null,"name": string,"parent_id"?: string | null,"rating_avg"?: number | null,"rating_count"?: number,"rating_dist"?: (number)[],"rating_sum"?: number,"release_year"?: number | null,"review_count"?: number,"search_text"?: string,"sizes_ml"?: (number)[],"slug": string,"source_candidate_url"?: string | null,"source_checked_at"?: string | null,"source_domain"?: never,"source_http_status"?: number | null,"source_kind"?: string | null,"source_note"?: string | null,"source_status"?: string | null,"source_url"?: string | null,"updated_at"?: string,"verified_on"?: string | null
                  }
                  Update: {
                    "accords"?: (string)[],"brand_id"?: string,"brand_line_id"?: string | null,"concentration"?: Database["public"]['Enums']["fragrance_concentration"],"confidence"?: string | null,"created_at"?: string,"data_source"?: string | null,"demo_entry_count"?: number,"demo_rating_avg"?: number | null,"demo_rating_count"?: number,"demo_rating_sum"?: number,"description_en"?: string | null,"description_es"?: string | null,"diary_count"?: number,"discontinued"?: boolean | null,"family_id"?: number | null,"gender"?: string | null,"id"?: string,"image_credit"?: string | null,"image_url"?: string | null,"name"?: string,"parent_id"?: string | null,"rating_avg"?: number | null,"rating_count"?: number,"rating_dist"?: (number)[],"rating_sum"?: number,"release_year"?: number | null,"review_count"?: number,"search_text"?: string,"sizes_ml"?: (number)[],"slug"?: string,"source_candidate_url"?: string | null,"source_checked_at"?: string | null,"source_domain"?: never,"source_http_status"?: number | null,"source_kind"?: string | null,"source_note"?: string | null,"source_status"?: string | null,"source_url"?: string | null,"updated_at"?: string,"verified_on"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "fragrances_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brand_stats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fragrances_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fragrances_brand_line_id_fkey"
      columns: ["brand_line_id"]
isOneToOne: false
      referencedRelation: "brand_lines"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fragrances_family_id_fkey"
      columns: ["family_id"]
isOneToOne: false
      referencedRelation: "fragrance_families"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fragrances_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "fragrances"
      referencedColumns: ["id"]
    }
                  ]
                },"layering_items": {
                  Row: {
                    "fragrance_id": string,"layering_id": string,"percentage": number,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "fragrance_id": string,"layering_id": string,"percentage": number,"position": number
                  }
                  Update: {
                    "fragrance_id"?: string,"layering_id"?: string,"percentage"?: number,"position"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "layering_items_fragrance_id_fkey"
      columns: ["fragrance_id"]
isOneToOne: false
      referencedRelation: "fragrances"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "layering_items_layering_id_fkey"
      columns: ["layering_id"]
isOneToOne: false
      referencedRelation: "layerings"
      referencedColumns: ["id"]
    }
                  ]
                },"layering_likes": {
                  Row: {
                    "created_at": string,"layering_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"layering_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"layering_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "layering_likes_layering_id_fkey"
      columns: ["layering_id"]
isOneToOne: false
      referencedRelation: "layerings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "layering_likes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"layering_saves": {
                  Row: {
                    "created_at": string,"layering_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"layering_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"layering_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "layering_saves_layering_id_fkey"
      columns: ["layering_id"]
isOneToOne: false
      referencedRelation: "layerings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "layering_saves_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"layerings": {
                  Row: {
                    "application": string | null,"created_at": string,"description": string | null,"id": string,"is_public": boolean,"item_count": number,"like_count": number,"save_count": number,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application"?: string | null,"created_at"?: string,"description"?: string | null,"id"?: string,"is_public"?: boolean,"item_count"?: number,"like_count"?: number,"save_count"?: number,"title": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "application"?: string | null,"created_at"?: string,"description"?: string | null,"id"?: string,"is_public"?: boolean,"item_count"?: number,"like_count"?: number,"save_count"?: number,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "layerings_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"list_fragrances": {
                  Row: {
                    "added_at": string,"fragrance_id": string,"list_id": string,"note": string | null,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "added_at"?: string,"fragrance_id": string,"list_id": string,"note"?: string | null,"position": number
                  }
                  Update: {
                    "added_at"?: string,"fragrance_id"?: string,"list_id"?: string,"note"?: string | null,"position"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "list_fragrances_fragrance_id_fkey"
      columns: ["fragrance_id"]
isOneToOne: false
      referencedRelation: "fragrances"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "list_fragrances_list_id_fkey"
      columns: ["list_id"]
isOneToOne: false
      referencedRelation: "lists"
      referencedColumns: ["id"]
    }
                  ]
                },"list_likes": {
                  Row: {
                    "created_at": string,"list_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"list_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"list_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "list_likes_list_id_fkey"
      columns: ["list_id"]
isOneToOne: false
      referencedRelation: "lists"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "list_likes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"lists": {
                  Row: {
                    "cover_image_url": string | null,"created_at": string,"description": string | null,"id": string,"is_public": boolean,"is_ranked": boolean,"item_count": number,"like_count": number,"title": string,"updated_at": string,"user_id": string,"video_platform": string | null,"video_title": string | null,"video_url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cover_image_url"?: string | null,"created_at"?: string,"description"?: string | null,"id"?: string,"is_public"?: boolean,"is_ranked"?: boolean,"item_count"?: number,"like_count"?: number,"title": string,"updated_at"?: string,"user_id": string,"video_platform"?: string | null,"video_title"?: string | null,"video_url"?: string | null
                  }
                  Update: {
                    "cover_image_url"?: string | null,"created_at"?: string,"description"?: string | null,"id"?: string,"is_public"?: boolean,"is_ranked"?: boolean,"item_count"?: number,"like_count"?: number,"title"?: string,"updated_at"?: string,"user_id"?: string,"video_platform"?: string | null,"video_title"?: string | null,"video_url"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "lists_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"news_article_brands": {
                  Row: {
                    "article_id": string,"brand_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "article_id": string,"brand_id": string
                  }
                  Update: {
                    "article_id"?: string,"brand_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "news_article_brands_article_id_fkey"
      columns: ["article_id"]
isOneToOne: false
      referencedRelation: "news_articles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "news_article_brands_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brand_stats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "news_article_brands_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["id"]
    }
                  ]
                },"news_article_fragrances": {
                  Row: {
                    "article_id": string,"fragrance_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "article_id": string,"fragrance_id": string
                  }
                  Update: {
                    "article_id"?: string,"fragrance_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "news_article_fragrances_article_id_fkey"
      columns: ["article_id"]
isOneToOne: false
      referencedRelation: "news_articles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "news_article_fragrances_fragrance_id_fkey"
      columns: ["fragrance_id"]
isOneToOne: false
      referencedRelation: "fragrances"
      referencedColumns: ["id"]
    }
                  ]
                },"news_articles": {
                  Row: {
                    "ai_assisted": boolean,"body_en": string | null,"body_es": string | null,"category": Database["public"]['Enums']["news_category"],"created_at": string,"excerpt_en": string | null,"excerpt_es": string | null,"id": string,"is_demo": boolean,"is_featured": boolean,"published_at": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"slug": string,"source_id": string | null,"source_name": string | null,"source_published_at": string | null,"source_url": string | null,"status": Database["public"]['Enums']["news_status"],"title_en": string | null,"title_es": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_assisted"?: boolean,"body_en"?: string | null,"body_es"?: string | null,"category": Database["public"]['Enums']["news_category"],"created_at"?: string,"excerpt_en"?: string | null,"excerpt_es"?: string | null,"id"?: string,"is_demo"?: boolean,"is_featured"?: boolean,"published_at"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"slug": string,"source_id"?: string | null,"source_name"?: string | null,"source_published_at"?: string | null,"source_url"?: string | null,"status"?: Database["public"]['Enums']["news_status"],"title_en"?: string | null,"title_es"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "ai_assisted"?: boolean,"body_en"?: string | null,"body_es"?: string | null,"category"?: Database["public"]['Enums']["news_category"],"created_at"?: string,"excerpt_en"?: string | null,"excerpt_es"?: string | null,"id"?: string,"is_demo"?: boolean,"is_featured"?: boolean,"published_at"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"slug"?: string,"source_id"?: string | null,"source_name"?: string | null,"source_published_at"?: string | null,"source_url"?: string | null,"status"?: Database["public"]['Enums']["news_status"],"title_en"?: string | null,"title_es"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "news_articles_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "news_articles_source_id_fkey"
      columns: ["source_id"]
isOneToOne: false
      referencedRelation: "news_sources"
      referencedColumns: ["id"]
    }
                  ]
                },"news_fetch_logs": {
                  Row: {
                    "ai_input_tokens": number,"ai_output_tokens": number,"error": string | null,"finished_at": string | null,"id": string,"items_duplicate": number,"items_found": number,"items_new": number,"source_id": string | null,"started_at": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_input_tokens"?: number,"ai_output_tokens"?: number,"error"?: string | null,"finished_at"?: string | null,"id"?: string,"items_duplicate"?: number,"items_found"?: number,"items_new"?: number,"source_id"?: string | null,"started_at"?: string,"status"?: string
                  }
                  Update: {
                    "ai_input_tokens"?: number,"ai_output_tokens"?: number,"error"?: string | null,"finished_at"?: string | null,"id"?: string,"items_duplicate"?: number,"items_found"?: number,"items_new"?: number,"source_id"?: string | null,"started_at"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "news_fetch_logs_source_id_fkey"
      columns: ["source_id"]
isOneToOne: false
      referencedRelation: "news_sources"
      referencedColumns: ["id"]
    }
                  ]
                },"news_sources": {
                  Row: {
                    "created_at": string,"feed_url": string | null,"homepage_url": string,"id": string,"is_active": boolean,"language": string,"last_fetched_at": string | null,"name": string,"terms_checked_on": string | null,"terms_notes": string | null,"terms_url": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"feed_url"?: string | null,"homepage_url": string,"id"?: string,"is_active"?: boolean,"language"?: string,"last_fetched_at"?: string | null,"name": string,"terms_checked_on"?: string | null,"terms_notes"?: string | null,"terms_url"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"feed_url"?: string | null,"homepage_url"?: string,"id"?: string,"is_active"?: boolean,"language"?: string,"last_fetched_at"?: string | null,"name"?: string,"terms_checked_on"?: string | null,"terms_notes"?: string | null,"terms_url"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"notes": {
                  Row: {
                    "id": string,"name_en": string,"name_es": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"name_en": string,"name_es": string,"slug": string
                  }
                  Update: {
                    "id"?: string,"name_en"?: string,"name_es"?: string,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"perfumers": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"slug": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profile_favorites": {
                  Row: {
                    "fragrance_id": string,"position": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "fragrance_id": string,"position": number,"user_id": string
                  }
                  Update: {
                    "fragrance_id"?: string,"position"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profile_favorites_fragrance_id_fkey"
      columns: ["fragrance_id"]
isOneToOne: false
      referencedRelation: "fragrances"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profile_favorites_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"banner_path": string | null,"banner_position_x": number,"banner_position_y": number,"bio": string | null,"created_at": string,"display_name": string | null,"id": string,"is_admin": boolean,"is_demo": boolean,"is_founder": boolean,"is_test": boolean,"locale": string,"location": string | null,"updated_at": string,"username": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"banner_path"?: string | null,"banner_position_x"?: number,"banner_position_y"?: number,"bio"?: string | null,"created_at"?: string,"display_name"?: string | null,"id": string,"is_admin"?: boolean,"is_demo"?: boolean,"is_founder"?: boolean,"is_test"?: boolean,"locale"?: string,"location"?: string | null,"updated_at"?: string,"username": string
                  }
                  Update: {
                    "avatar_url"?: string | null,"banner_path"?: string | null,"banner_position_x"?: number,"banner_position_y"?: number,"bio"?: string | null,"created_at"?: string,"display_name"?: string | null,"id"?: string,"is_admin"?: boolean,"is_demo"?: boolean,"is_founder"?: boolean,"is_test"?: boolean,"locale"?: string,"location"?: string | null,"updated_at"?: string,"username"?: string
                  }
                  Relationships: [
                    
                  ]
                },"review_comments": {
                  Row: {
                    "body": string,"created_at": string,"id": string,"review_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"id"?: string,"review_id": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"id"?: string,"review_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_comments_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_comments_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"review_likes": {
                  Row: {
                    "created_at": string,"review_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"review_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"review_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_likes_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_likes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"review_photos": {
                  Row: {
                    "created_at": string,"fragrance_id": string,"height": number,"id": string,"path": string,"position": number,"review_id": string,"thumb_path": string,"user_id": string,"width": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"fragrance_id": string,"height": number,"id"?: string,"path": string,"position"?: number,"review_id": string,"thumb_path": string,"user_id": string,"width": number
                  }
                  Update: {
                    "created_at"?: string,"fragrance_id"?: string,"height"?: number,"id"?: string,"path"?: string,"position"?: number,"review_id"?: string,"thumb_path"?: string,"user_id"?: string,"width"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_photos_fragrance_id_fkey"
      columns: ["fragrance_id"]
isOneToOne: false
      referencedRelation: "fragrances"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_photos_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_photos_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"review_translations": {
                  Row: {
                    "attempts": number,"created_at": string,"error": string | null,"model": string | null,"review_id": string,"source_language": string | null,"status": string,"target_language": string,"translated_body": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"created_at"?: string,"error"?: string | null,"model"?: string | null,"review_id": string,"source_language"?: string | null,"status"?: string,"target_language": string,"translated_body"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "attempts"?: number,"created_at"?: string,"error"?: string | null,"model"?: string | null,"review_id"?: string,"source_language"?: string | null,"status"?: string,"target_language"?: string,"translated_body"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_translations_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    }
                  ]
                },"reviews": {
                  Row: {
                    "body": string,"comment_count": number,"created_at": string,"fragrance_id": string,"id": string,"language": string | null,"like_count": number,"longevity": number | null,"projection": number | null,"seasons": (string)[],"sillage": number | null,"times": (string)[],"updated_at": string,"user_id": string,"value": number | null,"versatility": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"comment_count"?: number,"created_at"?: string,"fragrance_id": string,"id"?: string,"language"?: string | null,"like_count"?: number,"longevity"?: number | null,"projection"?: number | null,"seasons"?: (string)[],"sillage"?: number | null,"times"?: (string)[],"updated_at"?: string,"user_id": string,"value"?: number | null,"versatility"?: number | null
                  }
                  Update: {
                    "body"?: string,"comment_count"?: number,"created_at"?: string,"fragrance_id"?: string,"id"?: string,"language"?: string | null,"like_count"?: number,"longevity"?: number | null,"projection"?: number | null,"seasons"?: (string)[],"sillage"?: number | null,"times"?: (string)[],"updated_at"?: string,"user_id"?: string,"value"?: number | null,"versatility"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_diary_entry_fk"
      columns: ["user_id","fragrance_id"]
isOneToOne: true
      referencedRelation: "user_fragrances"
      referencedColumns: ["user_id","fragrance_id"]
    },{
      foreignKeyName: "reviews_fragrance_id_fkey"
      columns: ["fragrance_id"]
isOneToOne: false
      referencedRelation: "fragrances"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"user_fragrances": {
                  Row: {
                    "added_on": string,"bottle_sizes_ml": (number)[],"created_at": string,"fragrance_id": string,"id": string,"is_private": boolean,"notes": string | null,"quantity": number,"rated_at": string | null,"rating": number | null,"status": Database["public"]['Enums']["diary_status"],"tags": (string)[],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_on"?: string,"bottle_sizes_ml"?: (number)[],"created_at"?: string,"fragrance_id": string,"id"?: string,"is_private"?: boolean,"notes"?: string | null,"quantity"?: number,"rated_at"?: string | null,"rating"?: number | null,"status": Database["public"]['Enums']["diary_status"],"tags"?: (string)[],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "added_on"?: string,"bottle_sizes_ml"?: (number)[],"created_at"?: string,"fragrance_id"?: string,"id"?: string,"is_private"?: boolean,"notes"?: string | null,"quantity"?: number,"rated_at"?: string | null,"rating"?: number | null,"status"?: Database["public"]['Enums']["diary_status"],"tags"?: (string)[],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_fragrances_fragrance_id_fkey"
      columns: ["fragrance_id"]
isOneToOne: false
      referencedRelation: "fragrances"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_fragrances_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "brand_stats": {
                  Row: {
                    "country": string | null,"fragrance_count": number | null,"id": string,"name": string,"slug": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "add_list_item":
{ Args: { "p_fragrance_id": string,"p_list_id": string }; Returns: undefined
                           },
"admin_demo_coverage":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_demo_fill_ratings":
{ Args: { "p_batch"?: number }; Returns: number
                           },
"admin_set_brand_logo":
{ Args: { "p_brand_id": string,"p_domain"?: string,"p_logo_dark_url"?: string,"p_logo_url"?: string,"p_source": string }; Returns: undefined
                           },
"admin_set_fragrance_source":
{ Args: { "p_action": string,"p_fragrance_id": string,"p_http_status"?: number,"p_kind"?: string,"p_note"?: string,"p_status"?: string,"p_url"?: string }; Returns: undefined
                           },
"app_setting":
{ Args: { "p_key": string }; Returns: number
                           },
"apply_fragrance_demo_rating_delta":
{ Args: { "entries_delta": number,"new_r": number,"old_r": number,"target": string }; Returns: undefined
                           },
"apply_fragrance_rating_delta":
{ Args: { "entries_delta": number,"new_r": number,"old_r": number,"target": string }; Returns: undefined
                           },
"apply_rating_change":
{ Args: { "entries_delta": number,"new_r": number,"old_r": number,"target": string,"uid": string }; Returns: undefined
                           },
"bayesian_rating":
{ Args: { "c": number,"m": number,"r": number,"v": number }; Returns: number
                           },
"brand_profile":
{ Args: { "p_slug": string }; Returns: Json
                           },
"community_mean_rating":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"delete_my_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"demo_fill_ratings":
{ Args: { "p_include_low"?: boolean,"p_max_fragrances"?: number,"p_min_per_fragrance"?: number }; Returns: number
                           },
"demo_seed_active":
{ Args: { "uid": string }; Returns: boolean
                           },
"demo_top_rated":
{ Args: { "p_limit"?: number,"p_min_votes"?: number }; Returns: {
              "average": number,"fragrance_id": string,"votes": number
            }[]
                           },
"demo_unit":
{ Args: { "k": string }; Returns: number
                           },
"discover_facets":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"discover_profiles":
{ Args: { "p_limit"?: number }; Returns: {
              "avatar_url": string,"bio": string,"collection": number,"display_name": string,"id": string,"is_demo": boolean,"lists": number,"reviews": number,"username": string
            }[]
                           },
"discover_signals":
{ Args: { "p_limit"?: number }; Returns: Json
                           },
"feed_events":
{ Args: { "before_id"?: number,"page_size"?: number }; Returns: {
              "actor_id": string,
"created_at": string,
"diary_log_id": string | null,
"fragrance_id": string | null,
"id": number,
"list_id": string | null,
"review_id": string | null,
"target_user_id": string | null,
"type": Database["public"]['Enums']["activity_type"],
"user_fragrance_id": string | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "activity_events"
        isOneToOne: false
        isSetofReturn: true
      } },
"feed_events_v2":
{ Args: { "before_id"?: number,"p_kinds"?: (Database["public"]['Enums']["activity_type"])[],"p_scope"?: string,"page_size"?: number }; Returns: {
              "actor_id": string,
"created_at": string,
"diary_log_id": string | null,
"fragrance_id": string | null,
"id": number,
"list_id": string | null,
"review_id": string | null,
"target_user_id": string | null,
"type": Database["public"]['Enums']["activity_type"],
"user_fragrance_id": string | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "activity_events"
        isOneToOne: false
        isSetofReturn: true
      } },
"fragrance_rankings":
{ Args: { "p_brand"?: string,"p_concentration"?: Database["public"]['Enums']["fragrance_concentration"],"p_family"?: string,"p_gender"?: string,"p_kind": string,"p_limit"?: number,"p_offset"?: number }; Returns: {
              "average": number,"fragrance_id": string,"score": number,"total": number,"votes": number
            }[]
                           },
"fragrance_review_insights":
{ Args: { "p_fragrance_id": string }; Returns: Json
                           },
"fragrance_wear_votes":
{ Args: { "p_fragrance_id": string }; Returns: {
              "autumn": number,"day": number,"night": number,"spring": number,"summer": number,"voters": number,"winter": number
            }[]
                           },
"fragrances_for_wear":
{ Args: { "p_season"?: string,"p_time"?: string }; Returns: string[]
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_reserved_username":
{ Args: { "name": string }; Returns: boolean
                           },
"normalize_search":
{ Args: { "value": string }; Returns: string
                           },
"notification_replies":
{ Args: { "p_limit"?: number }; Returns: {
              "actor_avatar_url": string,"actor_display_name": string,"actor_is_demo": boolean,"actor_username": string,"body": string,"brand_name": string,"created_at": string,"fragrance_name": string,"id": string,"review_author_display_name": string,"review_author_username": string,"review_id": string
            }[]
                           },
"profile_origin":
{ Args: { "uid": string }; Returns: string
                           },
"profile_taste":
{ Args: { "p_user_id": string }; Returns: Json
                           },
"quick_search_brands":
{ Args: { "p_limit"?: number,"p_query": string }; Returns: {
              "country": string,"fragrances": number,"name": string,"slug": string
            }[]
                           },
"quick_search_fragrances":
{ Args: { "p_limit"?: number,"p_query": string }; Returns: {
              "brand_name": string,"concentration": Database["public"]['Enums']["fragrance_concentration"],"family_slug": string,"id": string,"image_url": string,"name": string,"release_year": number,"slug": string
            }[]
                           },
"quick_search_notes":
{ Args: { "p_limit"?: number,"p_query": string }; Returns: {
              "name_en": string,"name_es": string,"slug": string
            }[]
                           },
"rate_fragrance":
{ Args: { "p_fragrance_id": string,"p_rating": number }; Returns: undefined
                           },
"rating_bucket":
{ Args: { "r": number }; Returns: number
                           },
"recommend_fragrances":
{ Args: { "p_limit"?: number }; Returns: {
              "fragrance_id": string,"reason": string,"reason_slug": string,"score": number,"seed_id": string,"seeds": number
            }[]
                           },
"recommendation_seed_count":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"recompute_fragrance_rating_stats":
{ Args: { "target": string }; Returns: undefined
                           },
"refresh_fragrance_diary_stats":
{ Args: { "target": string }; Returns: undefined
                           },
"reorder_list_items":
{ Args: { "p_fragrance_ids": (string)[],"p_list_id": string }; Returns: undefined
                           },
"save_layering":
{ Args: { "p_application": string,"p_description": string,"p_fragrance_ids": (string)[],"p_id": string,"p_is_public": boolean,"p_percentages": (number)[],"p_title": string }; Returns: string
                           },
"set_profile_favorites":
{ Args: { "fragrance_ids": (string)[] }; Returns: undefined
                           },
"tags_are_valid":
{ Args: { "tags": (string)[] }; Returns: boolean
                           },
"wear_journal_stats":
{ Args: { "p_today": string,"p_user": string }; Returns: Json
                           },
"wrapped_year":
{ Args: { "p_year": number }; Returns: Json
                           },
"wrapped_years":
{ Args: Record<PropertyKey, never>; Returns: (number)[]
                           }
          }
          Enums: {
            "activity_type": "diary_entry"|"review"|"list"|"follow"|"diary_log"|"fragrance_like"|"review_like"|"list_like"|"favorite"|"rating","diary_status": "owned"|"tested"|"wishlist"|"finished","fragrance_concentration": "edc"|"edt"|"edp"|"parfum"|"extrait"|"other","news_category": "new_releases"|"industry"|"trends"|"niche"|"ingredients"|"events","news_status": "pending"|"approved"|"published"|"rejected"|"archived","note_layer": "top"|"heart"|"base"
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
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "activity_type": ["diary_entry", "review", "list", "follow", "diary_log", "fragrance_like", "review_like", "list_like", "favorite", "rating"],"diary_status": ["owned", "tested", "wishlist", "finished"],"fragrance_concentration": ["edc", "edt", "edp", "parfum", "extrait", "other"],"news_category": ["new_releases", "industry", "trends", "niche", "ingredients", "events"],"news_status": ["pending", "approved", "published", "rejected", "archived"],"note_layer": ["top", "heart", "base"]
          }
        }
} as const

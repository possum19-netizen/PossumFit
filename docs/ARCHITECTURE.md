# System Architecture & Database Design — PossumFit

## 1. System Architecture

PossumFit is a full-stack Personal Nutrition & Calorie Deficit Tracking System built with a three-tier architecture:

```mermaid
flowchart LR
    User["User Browser (Desktop / Mobile)"] -->|"HTTPS / REST"| FE["Frontend: React + TypeScript + Vite + Chart.js"]
    FE -->|"REST API + JWT Bearer"| BE["Backend: Node.js + Express + TypeScript"]
    BE -->|"SQL (pg Pool)"| DB[("PostgreSQL 16")]
    BE -->|"HTTPS (Server-side API Key)"| Gemini["Google Gemini API"]
```

### Key Architectural Principles
1. **API Key Security**: User-provided Google Gemini API keys are encrypted at rest using AES-256-GCM (`ENCRYPTION_SECRET`) and stored in PostgreSQL. Keys are never returned to the frontend in plaintext, never logged, and all Gemini requests are proxied through the backend.
2. **Data Isolation**: Every user-owned table (`user_profiles`, `food_logs`, `favorite_foods`, `weight_logs`, `daily_metrics`, `ai_messages`) is scoped by `user_id` enforced via JWT authentication middleware.
3. **Separated AI Service**: `gemini.service.ts` is decoupled from business logic and database queries, allowing model switching (`gemini-3.5-flash-lite` default, `gemini-3.8-flash`, `gemini-3.1-pro-preview`) via environment or user settings.
4. **Transparent Provenance**: Every food log records `data_source` (`database`, `user`, `ai`) and `confidence_level` (`high`, `medium`, `low`).

---

## 2. Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    users ||--o| user_profiles : has
    users ||--o{ foods : creates
    users ||--o{ food_logs : logs
    users ||--o{ favorite_foods : saves
    users ||--o{ weight_logs : records
    users ||--o{ daily_metrics : tracks
    users ||--o{ ai_messages : chats
    foods ||--o{ food_logs : referenced_by
    foods ||--o{ favorite_foods : favorited_in

    users {
        uuid id PK
        varchar email UK
        varchar password_hash
        varchar display_name
        text gemini_api_key_encrypted
        varchar gemini_model
        timestamp created_at
        timestamp updated_at
    }

    user_profiles {
        uuid id PK
        uuid user_id FK
        varchar gender
        int age
        numeric height_cm
        numeric current_weight_kg
        numeric target_weight_kg
        varchar activity_level
        numeric activity_factor
        varchar work_type
        int exercise_days_per_week
        varchar exercise_type
        varchar deficit_preset
        int daily_deficit_kcal
        numeric weekly_goal_kg
        varchar macro_preset
        int carb_pct
        int protein_pct
        int fat_pct
        text dietary_restrictions
        text health_goals
        numeric bmr_kcal
        numeric tdee_kcal
        numeric target_calories_kcal
        timestamp updated_at
    }

    foods {
        uuid id PK
        uuid user_id FK
        varchar name
        varchar category
        varchar default_portion_size
        numeric default_weight_g
        numeric calories
        numeric carbs_g
        numeric protein_g
        numeric fat_g
        numeric fiber_g
        numeric sugar_g
        numeric sodium_mg
        boolean is_public
        varchar data_source
        timestamp created_at
    }

    food_logs {
        uuid id PK
        uuid user_id FK
        uuid food_id FK
        date log_date
        varchar meal_type
        varchar food_name
        varchar portion_size
        numeric servings
        numeric weight_g
        numeric calories
        numeric carbs_g
        numeric protein_g
        numeric fat_g
        numeric fiber_g
        numeric sugar_g
        numeric sodium_mg
        varchar data_source
        varchar confidence_level
        jsonb ai_metadata
        timestamp created_at
        timestamp updated_at
    }

    favorite_foods {
        uuid id PK
        uuid user_id FK
        uuid food_id FK
        varchar food_name
        varchar portion_size
        numeric weight_g
        numeric calories
        numeric carbs_g
        numeric protein_g
        numeric fat_g
        numeric fiber_g
        numeric sugar_g
        numeric sodium_mg
        varchar data_source
        timestamp created_at
    }

    weight_logs {
        uuid id PK
        uuid user_id FK
        date log_date
        numeric weight_kg
        text note
        timestamp created_at
    }

    daily_metrics {
        uuid id PK
        uuid user_id FK
        date log_date
        int water_ml
        int activity_calories_burned
        timestamp updated_at
    }

    ai_messages {
        uuid id PK
        uuid user_id FK
        varchar role
        text content
        timestamp created_at
    }
```

-- Migration 001: Initial Schema for PossumFit

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS schema_migrations (
    version VARCHAR(64) PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    display_name VARCHAR(120) NOT NULL,
    gemini_api_key_encrypted TEXT,
    gemini_model VARCHAR(80) NOT NULL DEFAULT 'gemini-3.5-flash-lite',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    gender VARCHAR(16) NOT NULL CHECK (gender IN ('male', 'female')),
    age INT NOT NULL CHECK (age >= 13 AND age <= 120),
    height_cm NUMERIC(6,2) NOT NULL CHECK (height_cm >= 100 AND height_cm <= 250),
    current_weight_kg NUMERIC(6,2) NOT NULL CHECK (current_weight_kg >= 25 AND current_weight_kg <= 350),
    target_weight_kg NUMERIC(6,2) NOT NULL CHECK (target_weight_kg >= 25 AND target_weight_kg <= 350),
    activity_level VARCHAR(32) NOT NULL CHECK (activity_level IN ('sedentary', 'lightly_active', 'moderately_active', 'very_active', 'extra_active')),
    activity_factor NUMERIC(4,3) NOT NULL,
    work_type VARCHAR(120) NOT NULL DEFAULT 'นั่งทำงานเป็นหลัก',
    exercise_days_per_week INT NOT NULL DEFAULT 3 CHECK (exercise_days_per_week >= 0 AND exercise_days_per_week <= 7),
    exercise_type VARCHAR(120) NOT NULL DEFAULT 'เดินเร็ว / เวทเทรนนิ่ง',
    deficit_preset VARCHAR(32) NOT NULL DEFAULT 'moderate' CHECK (deficit_preset IN ('gradual', 'moderate', 'custom')),
    daily_deficit_kcal INT NOT NULL DEFAULT 500 CHECK (daily_deficit_kcal >= 0 AND daily_deficit_kcal <= 1500),
    weekly_goal_kg NUMERIC(4,2) NOT NULL DEFAULT 0.45,
    macro_preset VARCHAR(32) NOT NULL DEFAULT 'balanced' CHECK (macro_preset IN ('balanced', 'high_protein', 'low_fat', 'custom')),
    carb_pct INT NOT NULL DEFAULT 40 CHECK (carb_pct >= 0 AND carb_pct <= 100),
    protein_pct INT NOT NULL DEFAULT 30 CHECK (protein_pct >= 0 AND protein_pct <= 100),
    fat_pct INT NOT NULL DEFAULT 30 CHECK (fat_pct >= 0 AND fat_pct <= 100),
    dietary_restrictions TEXT DEFAULT '',
    health_goals TEXT DEFAULT '',
    bmr_kcal NUMERIC(8,2) NOT NULL DEFAULT 0,
    tdee_kcal NUMERIC(8,2) NOT NULL DEFAULT 0,
    target_calories_kcal NUMERIC(8,2) NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_macro_sum CHECK (carb_pct + protein_pct + fat_pct = 100)
);

CREATE TABLE IF NOT EXISTS foods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(80) NOT NULL DEFAULT 'ทั่วไป',
    default_portion_size VARCHAR(80) NOT NULL DEFAULT '1 หน่วยบริโภค',
    default_weight_g NUMERIC(8,2) NOT NULL DEFAULT 100,
    calories NUMERIC(8,2) NOT NULL DEFAULT 0,
    carbs_g NUMERIC(8,2) NOT NULL DEFAULT 0,
    protein_g NUMERIC(8,2) NOT NULL DEFAULT 0,
    fat_g NUMERIC(8,2) NOT NULL DEFAULT 0,
    fiber_g NUMERIC(8,2) NOT NULL DEFAULT 0,
    sugar_g NUMERIC(8,2) NOT NULL DEFAULT 0,
    sodium_mg NUMERIC(8,2) NOT NULL DEFAULT 0,
    is_public BOOLEAN NOT NULL DEFAULT FALSE,
    data_source VARCHAR(20) NOT NULL DEFAULT 'user' CHECK (data_source IN ('database', 'user', 'ai')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_foods_name ON foods (name);
CREATE INDEX IF NOT EXISTS idx_foods_public_user ON foods (is_public, user_id);

CREATE TABLE IF NOT EXISTS food_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    food_id UUID REFERENCES foods(id) ON DELETE SET NULL,
    log_date DATE NOT NULL,
    meal_type VARCHAR(20) NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack', 'beverage')),
    food_name VARCHAR(255) NOT NULL,
    portion_size VARCHAR(100) NOT NULL DEFAULT '1 หน่วยบริโภค',
    servings NUMERIC(6,2) NOT NULL DEFAULT 1 CHECK (servings > 0),
    weight_g NUMERIC(8,2) NOT NULL DEFAULT 100 CHECK (weight_g >= 0),
    calories NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (calories >= 0),
    carbs_g NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (carbs_g >= 0),
    protein_g NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (protein_g >= 0),
    fat_g NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (fat_g >= 0),
    fiber_g NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (fiber_g >= 0),
    sugar_g NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (sugar_g >= 0),
    sodium_mg NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (sodium_mg >= 0),
    data_source VARCHAR(20) NOT NULL CHECK (data_source IN ('database', 'user', 'ai')),
    confidence_level VARCHAR(20) NOT NULL DEFAULT 'high' CHECK (confidence_level IN ('high', 'medium', 'low')),
    ai_metadata JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_food_logs_user_date ON food_logs (user_id, log_date);
CREATE INDEX IF NOT EXISTS idx_food_logs_user_meal ON food_logs (user_id, log_date, meal_type);

CREATE TABLE IF NOT EXISTS favorite_foods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    food_id UUID REFERENCES foods(id) ON DELETE SET NULL,
    food_name VARCHAR(255) NOT NULL,
    portion_size VARCHAR(100) NOT NULL DEFAULT '1 หน่วยบริโภค',
    weight_g NUMERIC(8,2) NOT NULL DEFAULT 100,
    calories NUMERIC(8,2) NOT NULL DEFAULT 0,
    carbs_g NUMERIC(8,2) NOT NULL DEFAULT 0,
    protein_g NUMERIC(8,2) NOT NULL DEFAULT 0,
    fat_g NUMERIC(8,2) NOT NULL DEFAULT 0,
    fiber_g NUMERIC(8,2) NOT NULL DEFAULT 0,
    sugar_g NUMERIC(8,2) NOT NULL DEFAULT 0,
    sodium_mg NUMERIC(8,2) NOT NULL DEFAULT 0,
    data_source VARCHAR(20) NOT NULL DEFAULT 'user' CHECK (data_source IN ('database', 'user', 'ai')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_favorite_foods_user ON favorite_foods (user_id);

CREATE TABLE IF NOT EXISTS weight_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    log_date DATE NOT NULL,
    weight_kg NUMERIC(6,2) NOT NULL CHECK (weight_kg >= 25 AND weight_kg <= 350),
    note TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, log_date)
);

CREATE INDEX IF NOT EXISTS idx_weight_logs_user_date ON weight_logs (user_id, log_date DESC);

CREATE TABLE IF NOT EXISTS daily_metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    log_date DATE NOT NULL,
    water_ml INT NOT NULL DEFAULT 0 CHECK (water_ml >= 0 AND water_ml <= 20000),
    activity_calories_burned INT NOT NULL DEFAULT 0 CHECK (activity_calories_burned >= 0 AND activity_calories_burned <= 10000),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, log_date)
);

CREATE INDEX IF NOT EXISTS idx_daily_metrics_user_date ON daily_metrics (user_id, log_date);

CREATE TABLE IF NOT EXISTS ai_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_messages_user_created ON ai_messages (user_id, created_at DESC);

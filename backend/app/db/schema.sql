-- BeyondHype PostgreSQL Schema
-- Normalized relational schema separating evidence type, commercial disclosure,
-- ownership duration, and extracted aspect mentions.

CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    brand TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('earbuds', 'headphones')),
    price_inr INTEGER NOT NULL CHECK (price_inr > 0),
    launch_date DATE,
    official_marketing_phrases JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sources (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    platform TEXT NOT NULL CHECK (platform IN ('youtube', 'youtube_comment', 'reddit', 'first_party')),
    external_id TEXT NOT NULL,
    author_hash TEXT NOT NULL,
    url TEXT NOT NULL,
    published_at TIMESTAMPTZ,
    raw_text TEXT NOT NULL,
    normalized_text TEXT NOT NULL,
    evidence_type TEXT NOT NULL CHECK (
        evidence_type IN (
            'sponsored_creator',
            'independent_creator',
            'initial_impression',
            'short_term_owner',
            'long_term_owner',
            'unconfirmed_discussion'
        )
    ),
    commercial_disclosure TEXT NOT NULL CHECK (
        commercial_disclosure IN (
            'declared_sponsor',
            'affiliate_only',
            'self_purchased_claim',
            'undetermined'
        )
    ),
    ownership_duration_bucket TEXT NOT NULL CHECK (
        ownership_duration_bucket IN (
            'launch',
            'lt_30d',
            '30_90d',
            '90_180d',
            '180d_plus',
            'unknown'
        )
    ),
    ownership_confidence DOUBLE PRECISION NOT NULL CHECK (ownership_confidence >= 0.0 AND ownership_confidence <= 1.0),
    specificity_score DOUBLE PRECISION NOT NULL CHECK (specificity_score >= 0.0 AND specificity_score <= 1.0),
    duplicate_cluster_id TEXT,
    UNIQUE (platform, external_id)
);

CREATE INDEX IF NOT EXISTS idx_sources_product_duration
    ON sources (product_id, ownership_duration_bucket);

CREATE TABLE IF NOT EXISTS aspect_mentions (
    id TEXT PRIMARY KEY,
    source_id TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
    product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    aspect TEXT NOT NULL CHECK (
        aspect IN (
            'sound_quality',
            'anc',
            'comfort',
            'battery_longevity',
            'mic_quality',
            'build_durability',
            'after_sales_service'
        )
    ),
    sentiment_score DOUBLE PRECISION NOT NULL CHECK (sentiment_score >= -1.0 AND sentiment_score <= 1.0),
    severity TEXT NOT NULL CHECK (severity IN ('low', 'moderate', 'high')),
    quote_span TEXT NOT NULL,
    timestamp_sec INTEGER
);

CREATE INDEX IF NOT EXISTS idx_aspect_mentions_product_aspect
    ON aspect_mentions (product_id, aspect);

CREATE TABLE IF NOT EXISTS talking_point_clusters (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    representative_phrase TEXT NOT NULL,
    creator_count INTEGER NOT NULL CHECK (creator_count >= 0),
    total_creators INTEGER NOT NULL CHECK (total_creators >= 0),
    matches_official_spec BOOLEAN NOT NULL DEFAULT FALSE,
    member_source_ids JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE IF NOT EXISTS product_reports_cache (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    computed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    metrics_json JSONB NOT NULL,
    synthesized_summary_json JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS user_ownership_reports (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    stage_day INTEGER NOT NULL CHECK (stage_day IN (0, 30, 90, 180, 365)),
    price_paid_inr INTEGER CHECK (price_paid_inr > 0),
    aspect_ratings_json JSONB NOT NULL,
    issues_text TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

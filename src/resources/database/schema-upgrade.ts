import type { Sequelize } from 'sequelize-typescript';

let schemaUpgradePromise: Promise<void> | null = null;
let schemaReadyPromise: Promise<void> | null = null;

/**
 * Idempotently upgrades existing non-production Postgres tables so:
 * - users has avatar_url & avatar_file_id -> files(id)
 * - recipes has image_file_id -> files(id)
 * - legacy recipes.image_url values are migrated into files and dropped
 * - reviews allows multiple comments per user, nullable rating, and unary parent_id -> reviews(id)
 */
export async function ensureDatabaseSchemaUpgraded(
  sequelize: Sequelize,
): Promise<void> {
  if (
    typeof sequelize?.getDialect !== 'function' ||
    sequelize.getDialect() !== 'postgres' ||
    process.env.NODE_ENV === 'production'
  ) {
    return;
  }

  if (!schemaUpgradePromise) {
    schemaUpgradePromise = sequelize
      .query(
        `
        DO $$
        BEGIN
          IF EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = 'public' AND table_name = 'users'
          ) THEN
            IF NOT EXISTS (
              SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'avatar_url'
            ) THEN
              ALTER TABLE "users" ADD COLUMN "avatar_url" VARCHAR(500);
            END IF;

            IF EXISTS (
              SELECT 1 FROM information_schema.tables
              WHERE table_schema = 'public' AND table_name = 'files'
            ) AND NOT EXISTS (
              SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'avatar_file_id'
            ) THEN
              ALTER TABLE "users" ADD COLUMN "avatar_file_id" UUID REFERENCES "files" ("id") ON DELETE SET NULL;
            END IF;
          END IF;

          IF EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = 'public' AND table_name = 'recipes'
          ) THEN
            IF EXISTS (
              SELECT 1 FROM information_schema.tables
              WHERE table_schema = 'public' AND table_name = 'files'
            ) AND NOT EXISTS (
              SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public' AND table_name = 'recipes' AND column_name = 'image_file_id'
            ) THEN
              ALTER TABLE "recipes" ADD COLUMN "image_file_id" UUID REFERENCES "files" ("id") ON DELETE SET NULL;
            END IF;

            IF EXISTS (
              SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public' AND table_name = 'recipes' AND column_name = 'image_url'
            ) THEN
              INSERT INTO "files" (
                "id", "category", "filename", "original_name", "mimetype", "size", "storage_path", "url", "uploaded_by_id", "created_at", "updated_at"
              )
              SELECT DISTINCT ON (TRIM(r."image_url"))
                (
                  SUBSTR(md5(TRIM(r."image_url")), 1, 8) || '-' ||
                  SUBSTR(md5(TRIM(r."image_url")), 9, 4) || '-4' ||
                  SUBSTR(md5(TRIM(r."image_url")), 14, 3) || '-8' ||
                  SUBSTR(md5(TRIM(r."image_url")), 18, 3) || '-' ||
                  SUBSTR(md5(TRIM(r."image_url")), 21, 12)
                )::UUID,
                'foods'::"enum_files_category",
                'migrated-' || md5(TRIM(r."image_url")) || '.jpg',
                'migrated-food-image.jpg',
                'image/jpeg',
                0,
                'external/migrated-' || md5(TRIM(r."image_url")) || '.jpg',
                TRIM(r."image_url"),
                NULL,
                NOW(),
                NOW()
              FROM "recipes" r
              WHERE r."image_url" IS NOT NULL
                AND LENGTH(TRIM(r."image_url")) > 0
                AND NOT EXISTS (
                  SELECT 1 FROM "files" f WHERE f."url" = TRIM(r."image_url")
                );

              UPDATE "recipes" r
              SET "image_file_id" = f."id"
              FROM "files" f
              WHERE r."image_file_id" IS NULL
                AND r."image_url" IS NOT NULL
                AND LENGTH(TRIM(r."image_url")) > 0
                AND f."url" = TRIM(r."image_url");

              ALTER TABLE "recipes" DROP COLUMN "image_url";
            END IF;
          END IF;

          IF EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = 'public' AND table_name = 'reviews'
          ) THEN
            ALTER TABLE "reviews" DROP CONSTRAINT IF EXISTS "reviews_user_recipe_unique";
            DROP INDEX IF EXISTS "reviews_user_recipe_unique";

            IF EXISTS (
              SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public'
                AND table_name = 'reviews'
                AND column_name = 'rating'
                AND is_nullable = 'NO'
            ) THEN
              ALTER TABLE "reviews" ALTER COLUMN "rating" DROP NOT NULL;
            END IF;

            IF NOT EXISTS (
              SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public'
                AND table_name = 'reviews'
                AND column_name = 'parent_id'
            ) THEN
              ALTER TABLE "reviews" ADD COLUMN "parent_id" UUID REFERENCES "reviews" ("id") ON DELETE CASCADE;
            END IF;

            CREATE INDEX IF NOT EXISTS "reviews_parent_id_idx" ON "reviews" ("parent_id");
            CREATE INDEX IF NOT EXISTS "reviews_recipe_created_idx" ON "reviews" ("recipe_id", "created_at");
          END IF;
        END$$;
        `,
      )
      .then(() => undefined);
  }

  return schemaUpgradePromise;
}

/**
 * Runs schema upgrades before sequelize.sync() so indexes on newly added columns
 * (e.g. reviews.parent_id) never fail on pre-existing Postgres tables.
 */
export async function ensureDatabaseSchemaReady(
  sequelize: Sequelize,
  synchronize = process.env.NODE_ENV !== 'production',
): Promise<void> {
  if (
    typeof sequelize?.getDialect !== 'function' ||
    sequelize.getDialect() !== 'postgres' ||
    process.env.NODE_ENV === 'production'
  ) {
    return;
  }

  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      await ensureDatabaseSchemaUpgraded(sequelize);
      if (synchronize && typeof sequelize.sync === 'function') {
        await sequelize.sync();
      }
    })();
  }

  return schemaReadyPromise;
}

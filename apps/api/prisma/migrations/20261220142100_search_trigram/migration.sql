CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX "User_username_trgm_idx"
ON "User"
USING GIN ("username" gin_trgm_ops);

CREATE INDEX "Hashtag_name_trgm_idx"
ON "Hashtag"
USING GIN ("name" gin_trgm_ops);

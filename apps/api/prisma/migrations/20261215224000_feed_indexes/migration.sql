CREATE INDEX "Post_createdAt_id_idx" ON "Post"("createdAt", "id");
DROP INDEX "PostHashtag_hashtagId_idx";
CREATE INDEX "PostHashtag_hashtagId_postId_idx" ON "PostHashtag"("hashtagId", "postId");

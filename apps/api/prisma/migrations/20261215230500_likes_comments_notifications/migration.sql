ALTER TYPE "NotificationType" ADD VALUE 'NEW_FOLLOWER';

ALTER TABLE "Notification" ADD COLUMN "commentId" TEXT;
CREATE UNIQUE INDEX "Notification_commentId_key" ON "Notification"("commentId");
CREATE INDEX "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt");

ALTER TABLE "Notification"
ADD CONSTRAINT "Notification_commentId_fkey"
FOREIGN KEY ("commentId") REFERENCES "Comment"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

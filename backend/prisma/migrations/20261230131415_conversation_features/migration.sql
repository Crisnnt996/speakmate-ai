-- CreateEnum
CREATE TYPE "FeedbackMode" AS ENUM ('FLUENCY', 'BALANCED', 'ACCURACY');

-- CreateEnum
CREATE TYPE "Persona" AS ENUM ('TUTOR', 'PARTNER', 'INTERVIEWER');

-- CreateEnum
CREATE TYPE "FeedbackCategory" AS ENUM ('GRAMMAR', 'VOCABULARY', 'EXPRESSION');

-- CreateEnum
CREATE TYPE "MediaKind" AS ENUM ('IMAGE', 'VIDEO');

-- CreateEnum
CREATE TYPE "ProposalStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');

-- CreateEnum
CREATE TYPE "ReviewKind" AS ENUM ('GRAMMAR', 'VOCABULARY', 'EXPRESSION', 'PRONUNCIATION');

-- AlterTable
ALTER TABLE "conversation_sessions" ADD COLUMN     "ai_role" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "feedback_mode" "FeedbackMode" NOT NULL DEFAULT 'BALANCED',
ADD COLUMN     "level" TEXT NOT NULL DEFAULT 'A2',
ADD COLUMN     "objectives" TEXT[],
ADD COLUMN     "persona" "Persona" NOT NULL DEFAULT 'PARTNER',
ADD COLUMN     "questions" TEXT[],
ADD COLUMN     "scenario" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "title" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "topic_id" TEXT,
ADD COLUMN     "vocabulary" TEXT[];

-- AlterTable
ALTER TABLE "messages" ADD COLUMN     "attachment_id" UUID,
ADD COLUMN     "weak_words" TEXT[];

-- CreateTable
CREATE TABLE "learner_profiles" (
    "user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "level" TEXT NOT NULL DEFAULT 'A2',
    "goals" TEXT NOT NULL DEFAULT '',
    "voice" TEXT NOT NULL DEFAULT 'en-US-JennyNeural',
    "speech_rate" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "feedback_mode" "FeedbackMode" NOT NULL DEFAULT 'BALANCED',

    CONSTRAINT "learner_profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "auth_sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "auth_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feedbacks" (
    "id" UUID NOT NULL,
    "message_id" UUID NOT NULL,
    "category" "FeedbackCategory" NOT NULL,
    "original" TEXT NOT NULL,
    "corrected" TEXT NOT NULL,
    "natural" TEXT NOT NULL,
    "explanation" TEXT NOT NULL,
    "important" BOOLEAN NOT NULL,

    CONSTRAINT "feedbacks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_items" (
    "id" UUID NOT NULL,
    "message_id" UUID NOT NULL,
    "kind" "MediaKind" NOT NULL,
    "external_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "thumbnail_url" TEXT NOT NULL,
    "source_url" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "license" TEXT NOT NULL,

    CONSTRAINT "media_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "video_proposals" (
    "id" UUID NOT NULL,
    "message_id" UUID NOT NULL,
    "query" TEXT NOT NULL,
    "status" "ProposalStatus" NOT NULL DEFAULT 'PENDING',

    CONSTRAINT "video_proposals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attachments" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "session_id" UUID,
    "mime_type" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session_reports" (
    "session_id" UUID NOT NULL,
    "content" JSONB NOT NULL,
    "generated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "session_reports_pkey" PRIMARY KEY ("session_id")
);

-- CreateTable
CREATE TABLE "pronunciation_attempts" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "reference_text" TEXT NOT NULL,
    "overall" DOUBLE PRECISION,
    "accuracy" DOUBLE PRECISION,
    "fluency" DOUBLE PRECISION,
    "prosody" DOUBLE PRECISION,
    "weak_words" TEXT[],
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pronunciation_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_items" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "session_id" UUID,
    "kind" "ReviewKind" NOT NULL,
    "prompt" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "stage" INTEGER NOT NULL DEFAULT 0,
    "due_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_attempts" (
    "id" UUID NOT NULL,
    "review_item_id" UUID NOT NULL,
    "remembered" BOOLEAN NOT NULL,
    "answered_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "auth_sessions_token_hash_key" ON "auth_sessions"("token_hash");

-- CreateIndex
CREATE INDEX "auth_sessions_user_id_idx" ON "auth_sessions"("user_id");

-- CreateIndex
CREATE INDEX "feedbacks_message_id_idx" ON "feedbacks"("message_id");

-- CreateIndex
CREATE INDEX "media_items_message_id_idx" ON "media_items"("message_id");

-- CreateIndex
CREATE UNIQUE INDEX "video_proposals_message_id_key" ON "video_proposals"("message_id");

-- CreateIndex
CREATE INDEX "attachments_user_id_idx" ON "attachments"("user_id");

-- CreateIndex
CREATE INDEX "pronunciation_attempts_user_id_created_at_idx" ON "pronunciation_attempts"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "review_items_user_id_due_at_idx" ON "review_items"("user_id", "due_at");

-- CreateIndex
CREATE UNIQUE INDEX "review_items_user_id_kind_answer_key" ON "review_items"("user_id", "kind", "answer");

-- CreateIndex
CREATE INDEX "review_attempts_review_item_id_idx" ON "review_attempts"("review_item_id");

-- AddForeignKey
ALTER TABLE "learner_profiles" ADD CONSTRAINT "learner_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_attachment_id_fkey" FOREIGN KEY ("attachment_id") REFERENCES "attachments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedbacks" ADD CONSTRAINT "feedbacks_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_items" ADD CONSTRAINT "media_items_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_proposals" ADD CONSTRAINT "video_proposals_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "conversation_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_reports" ADD CONSTRAINT "session_reports_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "conversation_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pronunciation_attempts" ADD CONSTRAINT "pronunciation_attempts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_items" ADD CONSTRAINT "review_items_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_items" ADD CONSTRAINT "review_items_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "conversation_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_attempts" ADD CONSTRAINT "review_attempts_review_item_id_fkey" FOREIGN KEY ("review_item_id") REFERENCES "review_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

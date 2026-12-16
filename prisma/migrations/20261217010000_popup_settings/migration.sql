CREATE TABLE "PopupSettings" (
    "id" TEXT NOT NULL,
    "config" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PopupSettings_pkey" PRIMARY KEY ("id")
);

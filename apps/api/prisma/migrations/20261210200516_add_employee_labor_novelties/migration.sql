-- CreateEnum
CREATE TYPE "LaborNoveltyType" AS ENUM ('INCAPACITY', 'ACCIDENT', 'VACATION', 'LEAVE', 'ABSENCE');

-- CreateEnum
CREATE TYPE "LaborNoveltyStatus" AS ENUM ('REGISTERED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateTable
CREATE TABLE "employee_labor_novelties" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "type" "LaborNoveltyType" NOT NULL,
    "status" "LaborNoveltyStatus" NOT NULL DEFAULT 'REGISTERED',
    "start_date" DATE NOT NULL,
    "end_date" DATE,
    "observations" TEXT,
    "incapacity_origin" VARCHAR(150),
    "issuing_entity" VARCHAR(150),
    "authorized_days" SMALLINT,
    "accident_details" TEXT,
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "employee_labor_novelties_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "employee_labor_novelties_company_type_status_idx" ON "employee_labor_novelties"("company_id", "type", "status");

-- CreateIndex
CREATE INDEX "employee_labor_novelties_employee_start_idx" ON "employee_labor_novelties"("employee_id", "start_date");

-- CreateIndex
CREATE INDEX "employee_labor_novelties_company_deleted_idx" ON "employee_labor_novelties"("company_id", "deleted_at");

-- AddForeignKey
ALTER TABLE "employee_labor_novelties" ADD CONSTRAINT "employee_labor_novelties_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_labor_novelties" ADD CONSTRAINT "employee_labor_novelties_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_labor_novelties" ADD CONSTRAINT "employee_labor_novelties_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

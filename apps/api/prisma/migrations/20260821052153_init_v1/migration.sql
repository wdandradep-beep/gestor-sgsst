-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED', 'REJECTED');

-- CreateEnum
CREATE TYPE "RegistrationIntent" AS ENUM ('COMPANY_MANAGER', 'AUDITOR');

-- CreateEnum
CREATE TYPE "PersonType" AS ENUM ('NATURAL', 'LEGAL');

-- CreateEnum
CREATE TYPE "EmployeeRegistrationStatus" AS ENUM ('DRAFT', 'FINALIZED');

-- CreateEnum
CREATE TYPE "EmploymentStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "HealthConditionStatus" AS ENUM ('NO', 'YES', 'PREFER_NOT_TO_SAY');

-- CreateEnum
CREATE TYPE "AuditStatus" AS ENUM ('DRAFT', 'IN_PROGRESS', 'IN_REVIEW', 'FINALIZED', 'REOPENED', 'CANCELED');

-- CreateEnum
CREATE TYPE "AnswerStatus" AS ENUM ('PENDING', 'COMPLIES', 'NON_COMPLIES', 'NOT_APPLICABLE');

-- CreateEnum
CREATE TYPE "ReviewStatus" AS ENUM ('PENDING', 'APPROVED', 'RETURNED');

-- CreateEnum
CREATE TYPE "ApplicabilityMode" AS ENUM ('MANUAL_EVALUATION', 'AUTO_NOT_APPLICABLE', 'EXCLUDED');

-- CreateEnum
CREATE TYPE "AuditRating" AS ENUM ('CRITICAL', 'MODERATELY_ACCEPTABLE', 'ACCEPTABLE');

-- CreateEnum
CREATE TYPE "ResponseAuthorRole" AS ENUM ('AUDITOR', 'SUPERVISOR', 'PLATFORM_ADMIN');

-- CreateEnum
CREATE TYPE "AuditAssignmentRole" AS ENUM ('LEAD_AUDITOR');

-- CreateEnum
CREATE TYPE "NormVersionStatus" AS ENUM ('DRAFT', 'ACTIVE', 'RETIRED');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "first_name" VARCHAR(80) NOT NULL,
    "last_name" VARCHAR(80) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "email_normalized" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "registration_intent" "RegistrationIntent",
    "status" "UserStatus" NOT NULL DEFAULT 'PENDING',
    "last_login_at" TIMESTAMPTZ(3),
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_profiles" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "phone" VARCHAR(30),
    "profession" VARCHAR(150),
    "job_title" VARCHAR(150),
    "professional_id" VARCHAR(100),
    "avatar_file_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "user_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "refresh_token_hash" VARCHAR(255) NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "revoked_at" TIMESTAMPTZ(3),
    "ip_hash" VARCHAR(128),
    "user_agent" VARCHAR(500),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" UUID NOT NULL,
    "code" VARCHAR(60) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "id" UUID NOT NULL,
    "code" VARCHAR(100) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "role_id" UUID NOT NULL,
    "permission_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role_id","permission_id")
);

-- CreateTable
CREATE TABLE "user_role_assignments" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "company_id" UUID,
    "assigned_by" UUID,
    "assigned_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "revoked_at" TIMESTAMPTZ(3),

    CONSTRAINT "user_role_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "companies" (
    "id" UUID NOT NULL,
    "legal_name" VARCHAR(200) NOT NULL,
    "trade_name" VARCHAR(200),
    "person_type" "PersonType" NOT NULL,
    "document_type" VARCHAR(50) NOT NULL,
    "document_number" VARCHAR(50) NOT NULL,
    "document_normalized" VARCHAR(50) NOT NULL,
    "tax_regime" VARCHAR(100),
    "legal_representative" VARCHAR(200) NOT NULL,
    "sgsst_responsible" VARCHAR(200) NOT NULL,
    "sgsst_email" VARCHAR(255) NOT NULL,
    "company_email" VARCHAR(255) NOT NULL,
    "phone" VARCHAR(30) NOT NULL,
    "declared_worker_count" INTEGER NOT NULL,
    "risk_class" SMALLINT NOT NULL,
    "ciiu_code" VARCHAR(20) NOT NULL,
    "economic_activity" TEXT NOT NULL,
    "department" VARCHAR(100) NOT NULL,
    "city" VARCHAR(100) NOT NULL,
    "address" VARCHAR(250) NOT NULL,
    "website" VARCHAR(255),
    "logo_file_id" UUID,
    "audit_limit_per_year" INTEGER,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_work_centers" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "address" VARCHAR(250),
    "city" VARCHAR(100),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "company_work_centers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_positions" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "description" TEXT,
    "risk_level" SMALLINT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "company_positions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_cost_centers" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "company_cost_centers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employees" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "document_type" VARCHAR(40) NOT NULL,
    "document_number" VARCHAR(50) NOT NULL,
    "document_normalized" VARCHAR(50) NOT NULL,
    "first_names" VARCHAR(150) NOT NULL,
    "last_names" VARCHAR(150) NOT NULL,
    "birth_date" DATE NOT NULL,
    "gender" VARCHAR(30) NOT NULL,
    "blood_type" VARCHAR(10),
    "education_level" VARCHAR(100),
    "photo_file_id" UUID,
    "hire_date" DATE NOT NULL,
    "termination_date" DATE,
    "contract_type" VARCHAR(100) NOT NULL,
    "position_id" UUID,
    "occupation" VARCHAR(150) NOT NULL,
    "profession" VARCHAR(150),
    "work_center_id" UUID NOT NULL,
    "cost_center_id" UUID,
    "salary_ibc" DECIMAL(14,2),
    "job_risk_level" SMALLINT,
    "eps" VARCHAR(150) NOT NULL,
    "arl" VARCHAR(150) NOT NULL,
    "pension_fund" VARCHAR(150) NOT NULL,
    "compensation_fund" VARCHAR(150),
    "phone" VARCHAR(30),
    "email" VARCHAR(255),
    "address" VARCHAR(250),
    "department" VARCHAR(100),
    "city" VARCHAR(100),
    "emergency_contact_name" VARCHAR(150),
    "emergency_contact_phone" VARCHAR(30),
    "emergency_relationship" VARCHAR(100),
    "registration_status" "EmployeeRegistrationStatus" NOT NULL DEFAULT 'DRAFT',
    "employment_status" "EmploymentStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_by" UUID NOT NULL,
    "finalized_by" UUID,
    "finalized_at" TIMESTAMPTZ(3),
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "employees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employee_private_health" (
    "id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "condition_report_status" "HealthConditionStatus" NOT NULL,
    "condition_ciphertext" BYTEA,
    "condition_nonce" BYTEA,
    "encryption_key_version" SMALLINT,
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "employee_private_health_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employee_status_history" (
    "id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "from_status" "EmploymentStatus" NOT NULL,
    "to_status" "EmploymentStatus" NOT NULL,
    "reason" TEXT NOT NULL,
    "effective_date" DATE NOT NULL,
    "changed_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "employee_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employee_change_sets" (
    "id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "changed_by" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "employee_change_sets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employee_change_fields" (
    "id" UUID NOT NULL,
    "change_set_id" UUID NOT NULL,
    "field_name" VARCHAR(100) NOT NULL,
    "old_value" JSONB,
    "new_value" JSONB,
    "sensitive" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "employee_change_fields_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "files" (
    "id" UUID NOT NULL,
    "original_name" VARCHAR(255) NOT NULL,
    "storage_key" VARCHAR(500) NOT NULL,
    "mime_type" VARCHAR(150) NOT NULL,
    "size_bytes" BIGINT NOT NULL,
    "sha256" VARCHAR(64) NOT NULL,
    "uploaded_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employee_documents" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "file_id" UUID NOT NULL,
    "category" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "document_date" DATE,
    "expiration_date" DATE,
    "uploaded_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "archived_at" TIMESTAMPTZ(3),
    "archived_by" UUID,
    "archive_reason" TEXT,

    CONSTRAINT "employee_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employee_document_access_grants" (
    "id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "auditor_user_id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "granted_by" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "valid_from" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "valid_until" TIMESTAMPTZ(3),
    "revoked_at" TIMESTAMPTZ(3),
    "revoked_by" UUID,
    "revoke_reason" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "employee_document_access_grants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "norms" (
    "id" UUID NOT NULL,
    "code" VARCHAR(80) NOT NULL,
    "name" VARCHAR(250) NOT NULL,
    "description" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "norms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "norm_versions" (
    "id" UUID NOT NULL,
    "norm_id" UUID NOT NULL,
    "version_code" VARCHAR(80) NOT NULL,
    "name" VARCHAR(250) NOT NULL,
    "valid_from" DATE,
    "valid_until" DATE,
    "status" "NormVersionStatus" NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "norm_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "phva_cycles" (
    "id" UUID NOT NULL,
    "norm_version_id" UUID NOT NULL,
    "code" VARCHAR(10) NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "reference_weight" DECIMAL(6,2) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "phva_cycles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "norm_sections" (
    "id" UUID NOT NULL,
    "norm_version_id" UUID NOT NULL,
    "phva_cycle_id" UUID NOT NULL,
    "parent_id" UUID,
    "code" VARCHAR(40) NOT NULL,
    "name" VARCHAR(250) NOT NULL,
    "section_type" VARCHAR(50),
    "sort_order" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "norm_sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "norm_items" (
    "id" UUID NOT NULL,
    "norm_version_id" UUID NOT NULL,
    "phva_cycle_id" UUID NOT NULL,
    "section_id" UUID NOT NULL,
    "numeral" VARCHAR(40) NOT NULL,
    "title" VARCHAR(500) NOT NULL,
    "criterion" TEXT,
    "verification_mode" TEXT,
    "base_weight" DECIMAL(6,2) NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "mandatory" BOOLEAN NOT NULL DEFAULT true,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "norm_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "applicability_profiles" (
    "id" UUID NOT NULL,
    "norm_version_id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "description" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "applicability_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "applicability_rules" (
    "id" UUID NOT NULL,
    "profile_id" UUID NOT NULL,
    "min_workers" INTEGER NOT NULL,
    "max_workers" INTEGER,
    "min_risk" SMALLINT NOT NULL,
    "max_risk" SMALLINT NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "applicability_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "applicability_profile_items" (
    "id" UUID NOT NULL,
    "profile_id" UUID NOT NULL,
    "norm_item_id" UUID NOT NULL,
    "mode" "ApplicabilityMode" NOT NULL,
    "visible_in_ui" BOOLEAN NOT NULL DEFAULT true,
    "weight_override" DECIMAL(6,2),
    "criterion_override" TEXT,
    "verification_override" TEXT,
    "sort_order" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "applicability_profile_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audits" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "norm_version_id" UUID NOT NULL,
    "applicability_profile_id" UUID NOT NULL,
    "code" VARCHAR(80) NOT NULL,
    "name" VARCHAR(250) NOT NULL,
    "period" INTEGER NOT NULL,
    "area" VARCHAR(200),
    "objective" TEXT,
    "scope" TEXT,
    "initial_notes" TEXT,
    "start_date" DATE NOT NULL,
    "planned_end_date" DATE,
    "finished_at" TIMESTAMPTZ(3),
    "status" "AuditStatus" NOT NULL DEFAULT 'DRAFT',
    "supervisor_id" UUID NOT NULL,
    "created_by" UUID NOT NULL,
    "declared_workers_snapshot" INTEGER NOT NULL,
    "risk_class_snapshot" SMALLINT NOT NULL,
    "company_snapshot" JSONB NOT NULL,
    "score_total" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "score_planear" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "score_hacer" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "score_verificar" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "score_actuar" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "rating" "AuditRating",
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "audits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_assignments" (
    "id" UUID NOT NULL,
    "audit_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "assignment_role" "AuditAssignmentRole" NOT NULL DEFAULT 'LEAD_AUDITOR',
    "assigned_by" UUID NOT NULL,
    "assigned_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "revoked_at" TIMESTAMPTZ(3),
    "revoked_by" UUID,
    "revoke_reason" TEXT,

    CONSTRAINT "audit_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_items" (
    "id" UUID NOT NULL,
    "audit_id" UUID NOT NULL,
    "source_norm_item_id" UUID NOT NULL,
    "phva_code_snapshot" VARCHAR(10) NOT NULL,
    "section_code_snapshot" VARCHAR(40) NOT NULL,
    "section_name_snapshot" VARCHAR(250) NOT NULL,
    "numeral_snapshot" VARCHAR(40) NOT NULL,
    "title_snapshot" VARCHAR(500) NOT NULL,
    "criterion_snapshot" TEXT,
    "verification_mode_snapshot" TEXT,
    "weight_snapshot" DECIMAL(6,2) NOT NULL,
    "applicability_mode" "ApplicabilityMode" NOT NULL,
    "visible_in_ui" BOOLEAN NOT NULL DEFAULT true,
    "mandatory" BOOLEAN NOT NULL DEFAULT true,
    "current_answer" "AnswerStatus" NOT NULL DEFAULT 'PENDING',
    "current_score" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "sort_order" INTEGER NOT NULL,
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "audit_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_item_responses" (
    "id" UUID NOT NULL,
    "audit_item_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "answer" "AnswerStatus" NOT NULL,
    "observation" TEXT,
    "justification" TEXT,
    "score" DECIMAL(6,2) NOT NULL,
    "responded_by" UUID NOT NULL,
    "author_role" "ResponseAuthorRole" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_item_responses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_item_reviews" (
    "id" UUID NOT NULL,
    "audit_item_id" UUID NOT NULL,
    "response_id" UUID NOT NULL,
    "status" "ReviewStatus" NOT NULL DEFAULT 'PENDING',
    "reason" TEXT,
    "reviewed_by" UUID NOT NULL,
    "reviewed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_item_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_evidences" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "audit_item_id" UUID NOT NULL,
    "response_id" UUID,
    "file_id" UUID NOT NULL,
    "description" TEXT,
    "uploaded_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "archived_at" TIMESTAMPTZ(3),
    "archived_by" UUID,
    "archive_reason" TEXT,

    CONSTRAINT "audit_evidences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_status_history" (
    "id" UUID NOT NULL,
    "audit_id" UUID NOT NULL,
    "from_status" "AuditStatus" NOT NULL,
    "to_status" "AuditStatus" NOT NULL,
    "reason" TEXT,
    "changed_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "company_id" UUID,
    "user_id" UUID NOT NULL,
    "entity_type" VARCHAR(100) NOT NULL,
    "entity_id" UUID NOT NULL,
    "action" VARCHAR(120) NOT NULL,
    "reason" TEXT,
    "before_data" JSONB,
    "after_data" JSONB,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_normalized_key" ON "users"("email_normalized");

-- CreateIndex
CREATE INDEX "users_status_deleted_at_idx" ON "users"("status", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "user_profiles_user_id_key" ON "user_profiles"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_profiles_avatar_file_id_key" ON "user_profiles"("avatar_file_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_sessions_refresh_token_hash_key" ON "user_sessions"("refresh_token_hash");

-- CreateIndex
CREATE INDEX "user_sessions_active_lookup_idx" ON "user_sessions"("user_id", "revoked_at", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "roles_code_key" ON "roles"("code");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_code_key" ON "permissions"("code");

-- CreateIndex
CREATE INDEX "user_role_assignments_user_active_idx" ON "user_role_assignments"("user_id", "active");

-- CreateIndex
CREATE INDEX "user_role_assignments_scope_idx" ON "user_role_assignments"("company_id", "role_id", "active");

-- CreateIndex
CREATE UNIQUE INDEX "companies_document_normalized_key" ON "companies"("document_normalized");

-- CreateIndex
CREATE UNIQUE INDEX "companies_logo_file_id_key" ON "companies"("logo_file_id");

-- CreateIndex
CREATE INDEX "companies_active_deleted_at_idx" ON "companies"("active", "deleted_at");

-- CreateIndex
CREATE INDEX "companies_legal_name_idx" ON "companies"("legal_name");

-- CreateIndex
CREATE INDEX "company_work_centers_company_active_idx" ON "company_work_centers"("company_id", "active");

-- CreateIndex
CREATE UNIQUE INDEX "company_work_centers_company_name_key" ON "company_work_centers"("company_id", "name");

-- CreateIndex
CREATE INDEX "company_positions_company_active_idx" ON "company_positions"("company_id", "active");

-- CreateIndex
CREATE UNIQUE INDEX "company_positions_company_name_key" ON "company_positions"("company_id", "name");

-- CreateIndex
CREATE INDEX "company_cost_centers_company_active_idx" ON "company_cost_centers"("company_id", "active");

-- CreateIndex
CREATE UNIQUE INDEX "company_cost_centers_company_code_key" ON "company_cost_centers"("company_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "employees_photo_file_id_key" ON "employees"("photo_file_id");

-- CreateIndex
CREATE INDEX "employees_company_status_idx" ON "employees"("company_id", "employment_status", "deleted_at");

-- CreateIndex
CREATE INDEX "employees_company_name_idx" ON "employees"("company_id", "last_names", "first_names");

-- CreateIndex
CREATE INDEX "employees_position_id_idx" ON "employees"("position_id");

-- CreateIndex
CREATE INDEX "employees_work_center_id_idx" ON "employees"("work_center_id");

-- CreateIndex
CREATE UNIQUE INDEX "employees_company_document_key" ON "employees"("company_id", "document_type", "document_normalized");

-- CreateIndex
CREATE UNIQUE INDEX "employee_private_health_employee_id_key" ON "employee_private_health"("employee_id");

-- CreateIndex
CREATE INDEX "employee_status_history_employee_created_idx" ON "employee_status_history"("employee_id", "created_at");

-- CreateIndex
CREATE INDEX "employee_change_sets_employee_created_idx" ON "employee_change_sets"("employee_id", "created_at");

-- CreateIndex
CREATE INDEX "employee_change_fields_change_set_id_idx" ON "employee_change_fields"("change_set_id");

-- CreateIndex
CREATE UNIQUE INDEX "files_storage_key_key" ON "files"("storage_key");

-- CreateIndex
CREATE INDEX "files_sha256_idx" ON "files"("sha256");

-- CreateIndex
CREATE UNIQUE INDEX "employee_documents_file_id_key" ON "employee_documents"("file_id");

-- CreateIndex
CREATE INDEX "employee_documents_employee_archived_idx" ON "employee_documents"("employee_id", "archived_at");

-- CreateIndex
CREATE INDEX "employee_documents_company_expiration_idx" ON "employee_documents"("company_id", "expiration_date");

-- CreateIndex
CREATE INDEX "document_access_grants_lookup_idx" ON "employee_document_access_grants"("document_id", "auditor_user_id", "revoked_at");

-- CreateIndex
CREATE INDEX "document_access_grants_company_auditor_idx" ON "employee_document_access_grants"("company_id", "auditor_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "norms_code_key" ON "norms"("code");

-- CreateIndex
CREATE INDEX "norm_versions_status_validity_idx" ON "norm_versions"("status", "valid_from", "valid_until");

-- CreateIndex
CREATE UNIQUE INDEX "norm_versions_norm_version_code_key" ON "norm_versions"("norm_id", "version_code");

-- CreateIndex
CREATE UNIQUE INDEX "phva_cycles_version_code_key" ON "phva_cycles"("norm_version_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "phva_cycles_version_sort_key" ON "phva_cycles"("norm_version_id", "sort_order");

-- CreateIndex
CREATE INDEX "norm_sections_parent_sort_idx" ON "norm_sections"("parent_id", "sort_order");

-- CreateIndex
CREATE INDEX "norm_sections_cycle_sort_idx" ON "norm_sections"("phva_cycle_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "norm_sections_version_code_key" ON "norm_sections"("norm_version_id", "code");

-- CreateIndex
CREATE INDEX "norm_items_section_sort_idx" ON "norm_items"("section_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "norm_items_version_numeral_key" ON "norm_items"("norm_version_id", "numeral");

-- CreateIndex
CREATE UNIQUE INDEX "applicability_profiles_version_code_key" ON "applicability_profiles"("norm_version_id", "code");

-- CreateIndex
CREATE INDEX "applicability_rules_active_priority_idx" ON "applicability_rules"("active", "priority");

-- CreateIndex
CREATE INDEX "applicability_rules_ranges_idx" ON "applicability_rules"("min_workers", "max_workers", "min_risk", "max_risk");

-- CreateIndex
CREATE INDEX "applicability_profile_items_render_idx" ON "applicability_profile_items"("profile_id", "mode", "visible_in_ui", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "applicability_profile_items_profile_item_key" ON "applicability_profile_items"("profile_id", "norm_item_id");

-- CreateIndex
CREATE INDEX "audits_company_status_period_idx" ON "audits"("company_id", "status", "period");

-- CreateIndex
CREATE INDEX "audits_supervisor_status_idx" ON "audits"("supervisor_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "audits_company_code_key" ON "audits"("company_id", "code");

-- CreateIndex
CREATE INDEX "audit_assignments_audit_active_idx" ON "audit_assignments"("audit_id", "active");

-- CreateIndex
CREATE INDEX "audit_assignments_user_active_idx" ON "audit_assignments"("user_id", "active");

-- CreateIndex
CREATE INDEX "audit_items_answer_lookup_idx" ON "audit_items"("audit_id", "applicability_mode", "current_answer");

-- CreateIndex
CREATE INDEX "audit_items_phva_sort_idx" ON "audit_items"("audit_id", "phva_code_snapshot", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "audit_items_audit_source_item_key" ON "audit_items"("audit_id", "source_norm_item_id");

-- CreateIndex
CREATE UNIQUE INDEX "audit_items_audit_numeral_key" ON "audit_items"("audit_id", "numeral_snapshot");

-- CreateIndex
CREATE INDEX "audit_item_responses_author_created_idx" ON "audit_item_responses"("responded_by", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "audit_item_responses_item_version_key" ON "audit_item_responses"("audit_item_id", "version");

-- CreateIndex
CREATE INDEX "audit_item_reviews_item_reviewed_idx" ON "audit_item_reviews"("audit_item_id", "reviewed_at");

-- CreateIndex
CREATE INDEX "audit_item_reviews_response_reviewed_idx" ON "audit_item_reviews"("response_id", "reviewed_at");

-- CreateIndex
CREATE UNIQUE INDEX "audit_evidences_file_id_key" ON "audit_evidences"("file_id");

-- CreateIndex
CREATE INDEX "audit_evidences_item_archived_idx" ON "audit_evidences"("audit_item_id", "archived_at");

-- CreateIndex
CREATE INDEX "audit_evidences_company_created_idx" ON "audit_evidences"("company_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_status_history_audit_created_idx" ON "audit_status_history"("audit_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_company_created_idx" ON "audit_logs"("company_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_entity_created_idx" ON "audit_logs"("entity_type", "entity_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_user_created_idx" ON "audit_logs"("user_id", "created_at");

-- AddForeignKey
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_avatar_file_id_fkey" FOREIGN KEY ("avatar_file_id") REFERENCES "files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_sessions" ADD CONSTRAINT "user_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_role_assignments" ADD CONSTRAINT "user_role_assignments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_role_assignments" ADD CONSTRAINT "user_role_assignments_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_role_assignments" ADD CONSTRAINT "user_role_assignments_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_role_assignments" ADD CONSTRAINT "user_role_assignments_assigned_by_fkey" FOREIGN KEY ("assigned_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "companies" ADD CONSTRAINT "companies_logo_file_id_fkey" FOREIGN KEY ("logo_file_id") REFERENCES "files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "companies" ADD CONSTRAINT "companies_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_work_centers" ADD CONSTRAINT "company_work_centers_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_positions" ADD CONSTRAINT "company_positions_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_cost_centers" ADD CONSTRAINT "company_cost_centers_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_photo_file_id_fkey" FOREIGN KEY ("photo_file_id") REFERENCES "files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_position_id_fkey" FOREIGN KEY ("position_id") REFERENCES "company_positions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_work_center_id_fkey" FOREIGN KEY ("work_center_id") REFERENCES "company_work_centers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_cost_center_id_fkey" FOREIGN KEY ("cost_center_id") REFERENCES "company_cost_centers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_finalized_by_fkey" FOREIGN KEY ("finalized_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_private_health" ADD CONSTRAINT "employee_private_health_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_status_history" ADD CONSTRAINT "employee_status_history_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_status_history" ADD CONSTRAINT "employee_status_history_changed_by_fkey" FOREIGN KEY ("changed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_change_sets" ADD CONSTRAINT "employee_change_sets_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_change_sets" ADD CONSTRAINT "employee_change_sets_changed_by_fkey" FOREIGN KEY ("changed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_change_fields" ADD CONSTRAINT "employee_change_fields_change_set_id_fkey" FOREIGN KEY ("change_set_id") REFERENCES "employee_change_sets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "files" ADD CONSTRAINT "files_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_documents" ADD CONSTRAINT "employee_documents_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_documents" ADD CONSTRAINT "employee_documents_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_documents" ADD CONSTRAINT "employee_documents_file_id_fkey" FOREIGN KEY ("file_id") REFERENCES "files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_documents" ADD CONSTRAINT "employee_documents_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_documents" ADD CONSTRAINT "employee_documents_archived_by_fkey" FOREIGN KEY ("archived_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_document_access_grants" ADD CONSTRAINT "employee_document_access_grants_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "employee_documents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_document_access_grants" ADD CONSTRAINT "employee_document_access_grants_auditor_user_id_fkey" FOREIGN KEY ("auditor_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_document_access_grants" ADD CONSTRAINT "employee_document_access_grants_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_document_access_grants" ADD CONSTRAINT "employee_document_access_grants_granted_by_fkey" FOREIGN KEY ("granted_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_document_access_grants" ADD CONSTRAINT "employee_document_access_grants_revoked_by_fkey" FOREIGN KEY ("revoked_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "norm_versions" ADD CONSTRAINT "norm_versions_norm_id_fkey" FOREIGN KEY ("norm_id") REFERENCES "norms"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phva_cycles" ADD CONSTRAINT "phva_cycles_norm_version_id_fkey" FOREIGN KEY ("norm_version_id") REFERENCES "norm_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "norm_sections" ADD CONSTRAINT "norm_sections_norm_version_id_fkey" FOREIGN KEY ("norm_version_id") REFERENCES "norm_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "norm_sections" ADD CONSTRAINT "norm_sections_phva_cycle_id_fkey" FOREIGN KEY ("phva_cycle_id") REFERENCES "phva_cycles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "norm_sections" ADD CONSTRAINT "norm_sections_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "norm_sections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "norm_items" ADD CONSTRAINT "norm_items_norm_version_id_fkey" FOREIGN KEY ("norm_version_id") REFERENCES "norm_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "norm_items" ADD CONSTRAINT "norm_items_phva_cycle_id_fkey" FOREIGN KEY ("phva_cycle_id") REFERENCES "phva_cycles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "norm_items" ADD CONSTRAINT "norm_items_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "norm_sections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applicability_profiles" ADD CONSTRAINT "applicability_profiles_norm_version_id_fkey" FOREIGN KEY ("norm_version_id") REFERENCES "norm_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applicability_rules" ADD CONSTRAINT "applicability_rules_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "applicability_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applicability_profile_items" ADD CONSTRAINT "applicability_profile_items_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "applicability_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applicability_profile_items" ADD CONSTRAINT "applicability_profile_items_norm_item_id_fkey" FOREIGN KEY ("norm_item_id") REFERENCES "norm_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audits" ADD CONSTRAINT "audits_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audits" ADD CONSTRAINT "audits_norm_version_id_fkey" FOREIGN KEY ("norm_version_id") REFERENCES "norm_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audits" ADD CONSTRAINT "audits_applicability_profile_id_fkey" FOREIGN KEY ("applicability_profile_id") REFERENCES "applicability_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audits" ADD CONSTRAINT "audits_supervisor_id_fkey" FOREIGN KEY ("supervisor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audits" ADD CONSTRAINT "audits_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_assignments" ADD CONSTRAINT "audit_assignments_audit_id_fkey" FOREIGN KEY ("audit_id") REFERENCES "audits"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_assignments" ADD CONSTRAINT "audit_assignments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_assignments" ADD CONSTRAINT "audit_assignments_assigned_by_fkey" FOREIGN KEY ("assigned_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_assignments" ADD CONSTRAINT "audit_assignments_revoked_by_fkey" FOREIGN KEY ("revoked_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_items" ADD CONSTRAINT "audit_items_audit_id_fkey" FOREIGN KEY ("audit_id") REFERENCES "audits"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_items" ADD CONSTRAINT "audit_items_source_norm_item_id_fkey" FOREIGN KEY ("source_norm_item_id") REFERENCES "norm_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_item_responses" ADD CONSTRAINT "audit_item_responses_audit_item_id_fkey" FOREIGN KEY ("audit_item_id") REFERENCES "audit_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_item_responses" ADD CONSTRAINT "audit_item_responses_responded_by_fkey" FOREIGN KEY ("responded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_item_reviews" ADD CONSTRAINT "audit_item_reviews_audit_item_id_fkey" FOREIGN KEY ("audit_item_id") REFERENCES "audit_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_item_reviews" ADD CONSTRAINT "audit_item_reviews_response_id_fkey" FOREIGN KEY ("response_id") REFERENCES "audit_item_responses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_item_reviews" ADD CONSTRAINT "audit_item_reviews_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_evidences" ADD CONSTRAINT "audit_evidences_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_evidences" ADD CONSTRAINT "audit_evidences_audit_item_id_fkey" FOREIGN KEY ("audit_item_id") REFERENCES "audit_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_evidences" ADD CONSTRAINT "audit_evidences_response_id_fkey" FOREIGN KEY ("response_id") REFERENCES "audit_item_responses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_evidences" ADD CONSTRAINT "audit_evidences_file_id_fkey" FOREIGN KEY ("file_id") REFERENCES "files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_evidences" ADD CONSTRAINT "audit_evidences_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_evidences" ADD CONSTRAINT "audit_evidences_archived_by_fkey" FOREIGN KEY ("archived_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_status_history" ADD CONSTRAINT "audit_status_history_audit_id_fkey" FOREIGN KEY ("audit_id") REFERENCES "audits"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_status_history" ADD CONSTRAINT "audit_status_history_changed_by_fkey" FOREIGN KEY ("changed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma, RegistrationIntent, UserStatus } from '@prisma/client';

import { CompanyClassificationService } from '../company-classification/company-classification.service';
import { assertRequiredCompanyText, companyData } from '../companies/company.utils';
import { AppException } from '../common/errors/app.exception';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateCompanyOnboardingDto } from './dto/create-company-onboarding.dto';

@Injectable()
export class OnboardingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly classification: CompanyClassificationService,
  ) {}

  async createCompany(userId: string, dto: CreateCompanyOnboardingDto) {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const user = await tx.user.findFirst({
            where: { id: userId, status: UserStatus.ACTIVE, deletedAt: null },
            select: { id: true, registrationIntent: true },
          });

          if (!user) {
            throw new AppException(
              HttpStatus.UNAUTHORIZED,
              'ACTIVE_ACCOUNT_REQUIRED',
              'Necesitas una cuenta activa para registrar una empresa.',
            );
          }

          if (user.registrationIntent !== RegistrationIntent.COMPANY_MANAGER) {
            throw new AppException(
              HttpStatus.FORBIDDEN,
              'COMPANY_ONBOARDING_NOT_ALLOWED',
              'Tu tipo de cuenta no permite completar el registro empresarial.',
            );
          }

          const completed = await tx.company.findFirst({
            where: {
              OR: [
                { createdBy: user.id },
                {
                  roleAssignments: {
                    some: { userId: user.id, role: { code: 'SUPERVISOR' } },
                  },
                },
              ],
            },
            select: { id: true },
          });

          if (completed) {
            throw new AppException(
              HttpStatus.CONFLICT,
              'ONBOARDING_ALREADY_COMPLETED',
              'El registro empresarial ya fue completado.',
            );
          }

          const data = companyData(dto);
          assertRequiredCompanyText(data);
          const existingDocument = await tx.company.findUnique({
            where: { documentNormalized: data.documentNormalized },
            select: { id: true },
          });

          if (existingDocument) {
            throw this.documentExists();
          }

          const classification = await this.classification.classify(
            data.declaredWorkerCount,
            data.riskClass,
            tx,
          );
          const supervisorRole = await tx.role.findFirst({
            where: { code: 'SUPERVISOR', active: true },
            select: { id: true, code: true, name: true },
          });

          if (!supervisorRole) {
            throw new AppException(
              HttpStatus.UNPROCESSABLE_ENTITY,
              'SUPERVISOR_ROLE_NOT_AVAILABLE',
              'El rol Supervisor no está disponible para completar el registro.',
            );
          }

          const company = await tx.company.create({
            data: { ...data, createdBy: user.id },
            include: { logoFile: true },
          });
          const assignment = await tx.userRoleAssignment.create({
            data: {
              userId: user.id,
              roleId: supervisorRole.id,
              companyId: company.id,
              assignedBy: user.id,
              active: true,
            },
          });

          await tx.auditLog.create({
            data: {
              companyId: company.id,
              userId: user.id,
              entityType: 'Company',
              entityId: company.id,
              action: 'COMPANY_ONBOARDING_COMPLETED',
              afterData: {
                legalName: company.legalName,
                documentNumber: company.documentNumber,
                declaredWorkerCount: company.declaredWorkerCount,
                riskClass: company.riskClass,
                profileCode: classification.profile.code,
                supervisorAssignmentId: assignment.id,
              },
            },
          });

          return {
            company: this.safeCompany(company),
            assignment: {
              id: assignment.id,
              role: { code: supervisorRole.code, name: supervisorRole.name },
            },
            applicability: {
              declaredWorkerCount: company.declaredWorkerCount,
              riskClass: company.riskClass,
              ...classification,
            },
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
          throw this.documentExists();
        }
        if (error.code === 'P2034') {
          throw new AppException(
            HttpStatus.CONFLICT,
            'ONBOARDING_CONFLICT',
            'El registro empresarial cambió durante la solicitud. Intenta nuevamente.',
          );
        }
      }
      throw error;
    }
  }

  private documentExists(): AppException {
    return new AppException(
      HttpStatus.CONFLICT,
      'COMPANY_ALREADY_EXISTS',
      'Ya existe una empresa registrada con este NIT o documento.',
    );
  }

  private safeCompany(company: {
    id: string;
    legalName: string;
    tradeName: string | null;
    personType: string;
    documentType: string;
    documentNumber: string;
    taxRegime: string | null;
    legalRepresentative: string;
    sgsstResponsible: string;
    sgsstEmail: string;
    companyEmail: string;
    phone: string;
    declaredWorkerCount: number;
    riskClass: number;
    ciiuCode: string;
    economicActivity: string;
    department: string;
    city: string;
    address: string;
    website: string | null;
    logoFileId: string | null;
    active: boolean;
    rowVersion: number;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return company;
  }
}

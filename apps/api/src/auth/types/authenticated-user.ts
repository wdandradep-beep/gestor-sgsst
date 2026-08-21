import type { Request } from 'express';

export interface AuthenticatedRole {
  code: string;
  name: string;
  companyId: string | null;
}

export interface AuthorizedCompany {
  id: string;
  legalName: string;
  documentNumber: string;
}

export interface AuthenticatedUser {
  id: string;
  sessionId: string;
  firstName: string;
  lastName: string;
  email: string;
  status: string;
  registrationIntent: string | null;
  profile: {
    phone: string | null;
    profession: string | null;
    jobTitle: string | null;
    professionalId: string | null;
  } | null;
  roles: AuthenticatedRole[];
  authorizedCompanies: AuthorizedCompany[];
  permissions: string[];
}

export interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
}

export interface AccessTokenPayload {
  sub: string;
  sid: string;
  type: 'access';
}

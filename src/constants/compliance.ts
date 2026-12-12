import compliance from '@/data/compliance.json';

export type ParsPermissionStatus = 'pending' | 'granted' | 'declined';

export type ComplianceInfo = {
  publicReleaseApproved: boolean;
  parsPermission: {
    requiredFrom: string;
    status: ParsPermissionStatus;
    scope: string | null;
    grantedAt: string | null;
    grantedBy: string | null;
    evidenceReference: string | null;
  };
  contactConsent: {
    required: boolean;
    policy: string;
    withdrawal: string;
  };
  notice: string;
  privacy: string;
};

export const complianceInfo: ComplianceInfo = compliance as ComplianceInfo;


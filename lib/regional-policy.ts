export type Jurisdiction = "EU" | "US" | "CN" | "BASELINE" | "UNKNOWN";

export type RegionalPolicy = {
  jurisdiction: Jurisdiction;
  aiDisclosureRequired: boolean;
  voiceSynthesisEnabled: boolean;
  analyticsEnabled: boolean;
  dataTransferRestricted: boolean;
  cookieConsentRequired: boolean;
  syntheticContentLabeling: boolean;
  features: {
    personalMind: boolean;
    voiceCalls: boolean;
    fileAttachments: boolean;
    newsletter: boolean;
  };
};

const BASELINE: RegionalPolicy = {
  jurisdiction: "BASELINE",
  aiDisclosureRequired: true,
  voiceSynthesisEnabled: false,
  analyticsEnabled: false,
  dataTransferRestricted: false,
  cookieConsentRequired: false,
  syntheticContentLabeling: true,
  features: { personalMind: true, voiceCalls: false, fileAttachments: true, newsletter: true },
};

export const POLICIES: Record<Jurisdiction, RegionalPolicy> = {
  EU: { ...BASELINE, jurisdiction: "EU", cookieConsentRequired: true, analyticsEnabled: false, voiceSynthesisEnabled: false },
  US: { ...BASELINE, jurisdiction: "US", cookieConsentRequired: false, analyticsEnabled: true, voiceSynthesisEnabled: false },
  CN: { ...BASELINE, jurisdiction: "CN", features: { personalMind: false, voiceCalls: false, fileAttachments: false, newsletter: false } },
  BASELINE,
  UNKNOWN: { ...BASELINE, jurisdiction: "UNKNOWN" },
};

export function policyFor(jurisdiction: Jurisdiction): RegionalPolicy {
  return POLICIES[jurisdiction] ?? POLICIES.UNKNOWN;
}

// Default to most protective when unknown.
export const DEFAULT_POLICY: RegionalPolicy = POLICIES.UNKNOWN;

import type { PreferredContact, ServiceType } from "../lib/enquiryApi";

/**
 * The words on the "Request a call-out" form.
 *
 * SERVICE LABELS: the Manager repository's WebsiteServiceTypes.Label, which is how staff see each
 * kind of work. The values themselves are the contract's (website.md, section 1).
 *
 * CONSENT: the website's enquiry form, frontend/src/components/inquiry/EnquiryForm.tsx on branch
 * feat/public-enquiry-form (website pull request #19, not merged), read on 28 December 2026, with
 * "enquiry" changed to "request". POPIA consent is specific to its wording, so the owner checks it
 * before release (docs/popia-note.md), and CONSENT_VERSION changes whenever the words change: it is
 * the only record the server keeps of what was agreed to.
 */

export const SERVICE_CHOICES: readonly { value: ServiceType; label: string }[] = [
  { value: "electrical", label: "Electrical" },
  { value: "refrigeration", label: "Refrigeration" },
  { value: "cold_room", label: "Cold room" },
  { value: "hvac", label: "Air conditioning" },
  { value: "emergency", label: "Emergency" },
  { value: "other", label: "Other" },
];

export const CONTACT_LABELS: Record<PreferredContact, string> = {
  phone: "Phone call",
  whatsapp: "WhatsApp",
  email: "Email",
};

export const CONSENT_TEXT =
  "I agree that Rams @Elec may use the details above to contact me about this request. " +
  "We keep them only for that purpose and do not share them. You can ask us to delete them at any time.";

/** Sent with every request. Change it whenever CONSENT_TEXT changes. */
export const CONSENT_VERSION = "app-2026-12-28";

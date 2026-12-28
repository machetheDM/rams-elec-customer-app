/**
 * The company's own details, mirrored for the app. One source of truth here, as on the website.
 *
 * SOURCE: the website repository, rams-elec-intelligence-platform-deployment,
 * frontend/src/lib/company.ts on branch feat/public-site-redesign at a35a8f1, read on
 * 28 December 2026. That file says where each value came from (the live ramsatelec.com site)
 * and that an invoice wins over it. If a value changes there, change it here and nowhere else.
 *
 * NOT info@ramsatelec.co.za: that mailbox receives nothing.
 */

export const COMPANY_NAME = "Rams @Elec (Pty) Ltd";

/** Primary phone number, as printed. */
export const PHONE_DISPLAY = "+27 71 101 8493";

/** Same number, dial-safe. Derived rather than retyped. */
export const PHONE_HREF = `tel:${PHONE_DISPLAY.replace(/[^+\d]/g, "")}`;

export const EMAIL = "ramsatelec@gmail.com";
export const EMAIL_HREF = `mailto:${EMAIL}`;

/** Where the company works, in its own words. */
export const AREAS = "Gauteng and Limpopo";

/** Opening hours, as published on the live site: all three lines. */
export const HOURS_LINES: readonly { days: string; time: string }[] = [
  { days: "Mon – Fri", time: "08:00 – 18:00" },
  { days: "Saturday", time: "09:00 – 16:00" },
  { days: "Sunday", time: "Emergency call-outs" },
];

export const WHAT_WE_DO =
  "Cold rooms, refrigeration, electrical installations and certificates of compliance, air conditioning, and emergency call-outs.";

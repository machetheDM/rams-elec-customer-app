/**
 * What the company does: titles and one-line summaries only.
 *
 * SOURCE: the website repository, frontend/src/lib/services.ts on branch
 * feat/public-site-redesign at a35a8f1, read on 28 December 2026 (SERVICE_GROUPS, the
 * `title` and `summary` of each group, copied word for word).
 *
 * NO PRICES AND NO RESPONSE-TIME PROMISES, as on the website: nothing records where a price
 * would come from. The call-out fee a customer pays is set per job by staff and read from the
 * server; it is never written here.
 */

export interface Service {
  id: string;
  title: string;
  summary: string;
}

export const SERVICES: readonly Service[] = [
  {
    id: "refrigeration",
    title: "Cold rooms and refrigeration",
    summary:
      "Cold rooms, chillers and condensers for shops, warehouses and anyone whose stock spoils when the temperature drifts.",
  },
  {
    id: "electrical",
    title: "Electrical installations and CoC",
    summary:
      "Distribution boards, wiring and certificates of compliance to SANS 10142, for homes, shops and industrial sites.",
  },
  {
    id: "hvac",
    title: "Air conditioning",
    summary: "Split, multi-split and ducted air conditioning — installed, serviced and repaired.",
  },
  {
    id: "backup-power",
    title: "Backup power",
    summary:
      "Generators, changeover switches and surge protection so load-shedding does not stop your work.",
  },
  {
    id: "emergency",
    title: "Emergency call-outs",
    summary:
      "Power failures, tripping boards and cold room breakdowns — any day of the week, including Sundays.",
  },
];

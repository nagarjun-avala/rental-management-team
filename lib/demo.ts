/**
 * Sample data for admin screens whose features arrive in later phases:
 * Phase 5 KYC and reports. (HomeTrust is real since stage 4.)
 * Every screen or panel that uses it shows a "Sample data · Phase N" tag.
 */
import type { Tone } from "@/components/common";

export const DEMO_QUEUES = {
  kyc: { count: 42, detail: "Oldest waiting 31 hours" },
};


// ---------- KYC (Phase 5) ----------
export const DEMO_KYC_QUEUE: { name: string; role: "Owner" | "Tenant"; docs: string; waiting: string; tone: Tone }[] = [
  { name: "Vikram Desai", role: "Owner", docs: "Ownership deed + ID", waiting: "31h", tone: "bad" },
  { name: "Priya Natarajan", role: "Tenant", docs: "ID", waiting: "26h", tone: "warn" },
  { name: "Imran Shaikh", role: "Owner", docs: "ID + power of attorney", waiting: "22h", tone: "warn" },
  { name: "Divya Prakash", role: "Tenant", docs: "ID", waiting: "19h", tone: "muted" },
  { name: "Lakshmi Reddy", role: "Owner", docs: "Ownership deed + ID", waiting: "12h", tone: "muted" },
  { name: "Manoj Kulkarni", role: "Tenant", docs: "ID + employer letter", waiting: "9h", tone: "muted" },
  { name: "Sunita Joshi", role: "Owner", docs: "ID", waiting: "4h", tone: "muted" },
  { name: "Anil Gupta", role: "Tenant", docs: "ID", waiting: "1h", tone: "muted" },
];

// ---------- Reports (Phase 5) ----------
export const DEMO_REPORTS = [
  { key: "collections", title: "Monthly collections", body: "Invoices, payments, late fees and payouts by city and owner.", tag: "Finance" },
  { key: "occupancy", title: "Occupancy and vacancy", body: "Let vs vacant days, time to let, rent changes at renewal.", tag: "Operations" },
  { key: "kyc", title: "KYC funnel", body: "Sign-up to verified, rejection reasons, time in queue.", tag: "Compliance" },
  { key: "disputes", title: "Disputes summary", body: "Volume, outcomes, amounts and resolution time by type.", tag: "Trust and safety" },
  { key: "fairness", title: "Score fairness audit", body: "HomeTrust bands by city, role and proxy groups.", tag: "Compliance" },
  { key: "growth", title: "Growth and retention", body: "New accounts, active users, churned owners and tenants.", tag: "Growth" },
] as const;
export const DEMO_CITY_PERF = [
  ["Bengaluru", 812, "₹3.94 Cr", "97.8%", "91%", 18],
  ["Hyderabad", 366, "₹1.41 Cr", "96.9%", "88%", 22],
  ["Pune", 274, "₹0.98 Cr", "97.4%", "86%", 24],
  ["Mumbai", 158, "₹1.32 Cr", "95.1%", "90%", 16],
  ["Chennai", 121, "₹0.44 Cr", "96.2%", "84%", 27],
  ["Others", 75, "₹0.33 Cr", "94.6%", "79%", 31],
] as const;
export const DEMO_SCHEDULED = [
  { title: "Monthly collections", when: "1st of month, 8 am · finance team", on: true },
  { title: "KYC funnel", when: "Every Monday, 9 am · trust team", on: true },
  { title: "Score fairness audit", when: "Quarterly · compliance", on: true },
  { title: "Disputes summary", when: "Every Friday · paused", on: false },
];

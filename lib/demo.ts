/**
 * Sample data for admin screens whose features arrive in later phases:
 * Phase 2 payments and ledger, Phase 3 disputes, Phase 4 HomeTrust scores, Phase 5 KYC and reports.
 * Every screen or panel that uses it shows a "Sample data · Phase N" tag.
 */
import type { Tone } from "@/components/common";

export const DEMO_RENT_PROCESSED = { value: "₹8.42 Cr", sub: "97.1% collected on time" };

export const DEMO_QUEUES = {
  kyc: { count: 42, detail: "Oldest waiting 31 hours" },
  disputes: { count: 7, detail: "2 past the 72-hour target" },
  appeals: { count: 5, detail: "Oldest opened 2 days ago" },
};

type Score = { value: number; band: string; trend: string; categories: { name: string; weight: string; val: number }[] };
export const DEMO_OWNER_SCORE: Score = {
  value: 731,
  band: "Good",
  trend: "+6 in the last 3 months",
  categories: [
    { name: "Maintenance response", weight: "25%", val: 78 },
    { name: "Expense reimbursement", weight: "15%", val: 70 },
    { name: "Listing honesty", weight: "15%", val: 92 },
    { name: "Deposit return", weight: "15%", val: 85 },
    { name: "Tenant ratings", weight: "15%", val: 80 },
    { name: "Compliance and KYC", weight: "10%", val: 96 },
    { name: "Tenant retention", weight: "5%", val: 62 },
  ],
};
export const DEMO_TENANT_SCORE: Score = {
  value: 768,
  band: "Good",
  trend: "+12 in the last 3 months",
  categories: [
    { name: "Payment reliability", weight: "30%", val: 96 },
    { name: "Property care", weight: "15%", val: 88 },
    { name: "Tenancy stability", weight: "15%", val: 74 },
    { name: "Conduct and disputes", weight: "15%", val: 91 },
    { name: "Affordability", weight: "10%", val: 72 },
    { name: "Verification", weight: "10%", val: 100 },
    { name: "Owner ratings", weight: "5%", val: 84 },
  ],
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

// ---------- Disputes (Phase 3) ----------
export const DEMO_DISPUTES: { id: string; property: string; parties: string; type: string; tone: Tone; amount: string; age: string; ageTone: Tone; assignee: string | null }[] = [
  { id: "DSP-0204", property: "Lakeview Residency 304", parties: "Aarav Mehta vs Ravi Shankar", type: "Deposit deduction", tone: "warn", amount: "₹42,000", age: "4d", ageTone: "bad", assignee: "SD" },
  { id: "DSP-0203", property: "Palm Court B-12", parties: "Nisha Rao vs Kavya Menon", type: "Repair over cap", tone: "info", amount: "₹12,800", age: "3d", ageTone: "bad", assignee: "MI" },
  { id: "DSP-0201", property: "Green Arcade 2C", parties: "Karthik S vs Deepak N", type: "Late fee", tone: "muted", amount: "₹1,500", age: "2d", ageTone: "warn", assignee: "AK" },
  { id: "DSP-0199", property: "Orchid Towers 1105", parties: "Priya N vs Imran Shaikh", type: "Deposit deduction", tone: "warn", amount: "₹96,000", age: "1d", ageTone: "muted", assignee: null },
  { id: "DSP-0198", property: "Sunrise Villas 7", parties: "Farhan Ali vs Vikram Desai", type: "Rent charge", tone: "muted", amount: "₹24,000", age: "1d", ageTone: "muted", assignee: "SD" },
  { id: "DSP-0197", property: "Prestige Lakeside 1204", parties: "Sneha Pillai vs Vikram Desai", type: "Unfair review", tone: "muted", amount: "—", age: "6h", ageTone: "muted", assignee: null },
];

export const DEMO_DISPUTE_TIMELINE: { title: string; when: string; body?: string; who: "owner" | "tenant" | "system" }[] = [
  { title: "Move-in report, 2 photos of walls", when: "1 Feb 2025 · signed by both", who: "system" },
  { title: "Owner: deduction of ₹42,000", when: "28 Nov", body: "Painter quote attached (₹28,000). Wardrobe door replaced, invoice ₹14,000.", who: "owner" },
  { title: "Tenant: disputes ₹34,000", when: "29 Nov", body: "Stayed 22 months. Lease says repainting after 2 years is the owner's cost.", who: "tenant" },
  { title: "Escalated to HomeLedger", when: "30 Nov · no reply from owner in 48 hours", who: "system" },
];

// ---------- Payments and ledger (Phase 2) ----------
export const DEMO_PAYMENT_KPIS = [
  { label: "Collected this month", value: "₹4.61 Cr", sub: "1,412 of 1,806 invoices paid" },
  { label: "Due, not yet paid", value: "₹3.38 Cr", sub: "Most due on the 5th" },
  { label: "Overdue", value: "₹11.2 L", sub: "43 invoices · reminders sent", bad: true },
  { label: "Payouts to owners", value: "₹4.48 Cr", sub: "Next settlement 5 Dec, 11 am" },
];
export const DEMO_PAYMENTS: { id: string; when: string; invoice: string; payer: string; method: string; amount: string; status: string; tone: Tone }[] = [
  { id: "pay_PxR8q2LmA1", when: "4 Dec, 9:14 am", invoice: "INV-1204", payer: "Aarav Mehta", method: "UPI", amount: "₹28,500", status: "Captured", tone: "good" },
  { id: "pay_PxR7Zt0kWd", when: "4 Dec, 8:52 am", invoice: "INV-1188", payer: "Sneha Pillai", method: "UPI", amount: "₹31,000", status: "Captured", tone: "good" },
  { id: "pay_PxR6Ka9nQe", when: "4 Dec, 8:31 am", invoice: "INV-1172", payer: "Manoj Kulkarni", method: "Card", amount: "₹45,000", status: "Failed", tone: "bad" },
  { id: "pay_PxR5Ym3sTb", when: "4 Dec, 7:40 am", invoice: "INV-1169", payer: "Divya Prakash", method: "Netbanking", amount: "₹26,000", status: "Pending", tone: "warn" },
  { id: "pay_PxQ9Wn4hCv", when: "3 Dec, 10:05 pm", invoice: "INV-1203", payer: "Nisha Rao", method: "UPI", amount: "₹34,000", status: "Captured", tone: "good" },
  { id: "pay_PxQ8Gp6dXz", when: "3 Dec, 6:47 pm", invoice: "INV-1160", payer: "Karthik S", method: "UPI", amount: "₹22,500", status: "Refunded", tone: "info" },
  { id: "pay_PxQ7Lr2fJn", when: "3 Dec, 4:12 pm", invoice: "INV-1201", payer: "Farhan Ali", method: "Card", amount: "₹48,000", status: "Disputed", tone: "bad" },
];
export const DEMO_RECON = {
  rows: [
    ["Gateway settled", "₹1,02,48,500"],
    ["Ledger: rent received", "₹1,02,94,500"],
    ["Gateway fees", "−₹18,446"],
  ],
  difference: "₹46,000",
  mismatches: [
    ["pay_PxP2Hk…", "Captured, not in settlement", "₹45,000"],
    ["pay_PxN8Qa…", "Amount differs by ₹1,000", "₹1,000"],
  ],
};
export const DEMO_LEDGER = [
  ["Tenant receivables", "₹3,49,20,000"],
  ["Platform clearing", "₹46,12,400"],
  ["Owner payables", "₹42,80,900"],
  ["Platform fee income", "₹4,61,000"],
];

// ---------- HomeTrust (Phase 4) ----------
export const DEMO_SCORE_DIST = [
  [300, 2], [350, 4], [400, 9], [450, 17], [500, 31], [550, 52], [600, 84], [650, 118], [700, 141], [750, 126], [800, 88], [850, 41],
] as const;
export const DEMO_MOVEMENTS: { name: string; role: string; change: string; up: boolean; why: string }[] = [
  { name: "Farhan Ali", role: "Tenant", change: "648 → 571", up: false, why: "Chargeback on rent + dispute lost" },
  { name: "Imran Shaikh", role: "Owner", change: "702 → 634", up: false, why: "3 urgent tickets missed" },
  { name: "Sneha Pillai", role: "Tenant", change: "694 → 778", up: true, why: "KYC verified + 6 on-time payments" },
  { name: "Deepak N", role: "Owner", change: "655 → 590", up: false, why: "Listing taken down" },
];
export const DEMO_APPEALS = [
  { name: "Karthik S", category: "Payment reliability", text: "Late payment on 1 Nov was a bank outage. UPI reference attached.", age: "2 days" },
  { name: "Kavya Menon", category: "Tenant ratings", text: "Tenant rating left after a dispute I won.", age: "1 day" },
  { name: "Divya Prakash", category: "Property care", text: "Ticket marked \"tenant damage\" but it was a burst pipe.", age: "5 hours" },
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

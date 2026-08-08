/**
 * Soft fallbacks when `/api/*` is unreachable (pre-seed / offline).
 * Prefer live API + seed DB — these mirror seed narrative, not DB IDs.
 */

import type { JobStatus } from "@/components/shared/status-badge";

export type DemoClientListItem = {
  id: string;
  legalName: string;
  tradeName: string | null;
  pan: string | null;
  gstin: string | null;
  entityType?: string | null;
  city?: string | null;
  activeJobCount: number;
  nextDueDate: string | null;
};

export type DemoJobListItem = {
  id: string;
  title: string;
  jobType: string;
  periodLabel: string | null;
  status: JobStatus;
  priority: string;
  dueDate: string | null;
  client: { id: string; legalName: string; pan: string | null };
  assignee: { id: string; name: string; email: string } | null;
};

export const DEMO_CLIENTS: DemoClientListItem[] = [
  {
    id: "demo-client-sharma",
    legalName: "Sharma Textiles Private Limited",
    tradeName: "Sharma Textiles",
    pan: "AABCS1234D",
    gstin: "07AABCS1234D1Z5",
    entityType: "Private Limited",
    city: "New Delhi",
    activeJobCount: 2,
    nextDueDate: "2026-08-12",
  },
  {
    id: "demo-client-mehta",
    legalName: "Mehta Trading LLP",
    tradeName: "Mehta Traders",
    pan: "AAEFM9876K",
    gstin: "27AAEFM9876K1Z2",
    entityType: "LLP",
    city: "Mumbai",
    activeJobCount: 1,
    nextDueDate: "2026-08-05",
  },
  {
    id: "demo-client-greenfield",
    legalName: "Greenfield Agro Industries Private Limited",
    tradeName: "Greenfield Agro",
    pan: "AADCG4567M",
    gstin: "09AADCG4567M1ZA",
    entityType: "Private Limited",
    city: "Lucknow",
    activeJobCount: 1,
    nextDueDate: "2026-08-20",
  },
  {
    id: "demo-client-patel",
    legalName: "Aarav Patel",
    tradeName: "Patel Consultancy",
    pan: "BKJPP1122Q",
    gstin: null,
    entityType: "Individual",
    city: "Ahmedabad",
    activeJobCount: 1,
    nextDueDate: "2026-09-01",
  },
  {
    id: "demo-client-nova",
    legalName: "Nova Soft Technologies Private Limited",
    tradeName: "NovaSoft",
    pan: "AABCN7788P",
    gstin: "29AABCN7788P1ZU",
    entityType: "Private Limited",
    city: "Bengaluru",
    activeJobCount: 1,
    nextDueDate: "2026-08-28",
  },
];

export const DEMO_JOBS: DemoJobListItem[] = [
  {
    id: "demo-job-gstr3b",
    title: "GSTR-3B July 2026",
    jobType: "GST_RETURN",
    periodLabel: "Jul 2026",
    status: "IN_PROGRESS",
    priority: "HIGH",
    dueDate: "2026-08-12",
    client: {
      id: "demo-client-sharma",
      legalName: "Sharma Textiles Private Limited",
      pan: "AABCS1234D",
    },
    assignee: {
      id: "demo-user-emp",
      name: "Aman Verma",
      email: "employee@demo.firm",
    },
  },
  {
    id: "demo-job-audit",
    title: "Statutory Audit FY 2025-26",
    jobType: "AUDIT",
    periodLabel: "FY 2025-26",
    status: "ASSIGNED",
    priority: "MEDIUM",
    dueDate: "2026-09-16",
    client: {
      id: "demo-client-sharma",
      legalName: "Sharma Textiles Private Limited",
      pan: "AABCS1234D",
    },
    assignee: {
      id: "demo-user-emp",
      name: "Aman Verma",
      email: "employee@demo.firm",
    },
  },
  {
    id: "demo-job-refund",
    title: "GST Refund — Export LUT",
    jobType: "GST_RETURN",
    periodLabel: "Q1 FY26",
    status: "WAITING_ON_CLIENT",
    priority: "URGENT",
    dueDate: "2026-08-05",
    client: {
      id: "demo-client-mehta",
      legalName: "Mehta Trading LLP",
      pan: "AAEFM9876K",
    },
    assignee: {
      id: "demo-user-emp",
      name: "Aman Verma",
      email: "employee@demo.firm",
    },
  },
  {
    id: "demo-job-tds",
    title: "TDS Return Q1 FY 2026-27",
    jobType: "TDS",
    periodLabel: "Q1 FY26-27",
    status: "IN_REVIEW",
    priority: "HIGH",
    dueDate: "2026-08-20",
    client: {
      id: "demo-client-greenfield",
      legalName: "Greenfield Agro Industries Private Limited",
      pan: "AADCG4567M",
    },
    assignee: {
      id: "demo-user-emp",
      name: "Aman Verma",
      email: "employee@demo.firm",
    },
  },
];

export type DemoKnowledgeItem = {
  id: string;
  title: string;
  status: "DRAFT" | "PENDING_REVIEW" | "PUBLISHED" | "REJECTED";
  tags: string[];
  summary: string;
  bodyMarkdown: string;
  createdBy: { name: string };
  publishedAt: string | null;
};

export const DEMO_KNOWLEDGE: DemoKnowledgeItem[] = [
  {
    id: "demo-kb-gst-late",
    title: "GST late fee & interest — working checklist",
    status: "PUBLISHED",
    tags: ["GST", "Compliance"],
    summary: "How the firm computes late fee and interest before filing.",
    bodyMarkdown: `## When this applies

Use when GSTR-3B is filed after the due date.

## Checklist

1. Confirm original due date for the return period.
2. Compute late fee under CGST/SGST (cap rules).
3. Compute interest on net tax liability @ 18% p.a.
4. Document calculation in job comments before filing.
5. Notify client of cash outflow before payment.

*AI assists; human remains responsible.*`,
    createdBy: { name: "Priya Sharma" },
    publishedAt: "2026-07-01T00:00:00.000Z",
  },
  {
    id: "demo-kb-itr",
    title: "ITR checklist — individuals with Form 16",
    status: "PUBLISHED",
    tags: ["ITR", "Income tax"],
    summary: "Intake checklist before drafting ITR-1 / ITR-2.",
    bodyMarkdown: `## Documents required

- Form 16 / 16A
- AIS / TIS download
- Bank interest certificates
- Capital gains statements (if any)

## Process

1. Reconcile AIS vs Form 16.
2. Flag mismatches in job comments.
3. Manager review before e-file.`,
    createdBy: { name: "Rajesh Kuchhal" },
    publishedAt: "2026-06-15T00:00:00.000Z",
  },
  {
    id: "demo-kb-draft",
    title: "E-way bill mismatch playbook (draft)",
    status: "PENDING_REVIEW",
    tags: ["GST", "Logistics"],
    summary: "Proposed SOP from Horizon Logistics engagement.",
    bodyMarkdown: `## Problem

Part B updates lagging → GSTR-1 vs e-way mismatches.

## Proposed steps

1. Pull e-way report weekly.
2. Match invoice series.
3. Client WhatsApp template for missing Part B.`,
    createdBy: { name: "Aman Verma" },
    publishedAt: null,
  },
];

export function getDemoClientDetail(id: string) {
  const base =
    DEMO_CLIENTS.find((c) => c.id === id) ?? DEMO_CLIENTS[0]!;
  const jobs = DEMO_JOBS.filter((j) => j.client.id === base.id);
  return {
    ...base,
    primaryEmail: "accounts@example.in",
    primaryPhone: "+91 98100 00000",
    notes: "Demo fallback client — sign in and seed DB for live data.",
    addressLine1: "Sample Address Line 1",
    state: "Delhi",
    pincode: "110001",
    contacts: [
      {
        id: "demo-contact",
        name: "Primary Contact",
        roleLabel: "Owner",
        phone: "+91 98100 00000",
        email: "accounts@example.in",
        isPrimary: true,
      },
    ],
    jobs: jobs.map((j) => ({
      ...j,
      description: "Demo job description",
      assignee: j.assignee,
    })),
    documents: [
      {
        id: "demo-doc-1",
        title: "Bank statement — Jul 2026.pdf",
        status: "READY",
        createdAt: "2026-08-01T10:00:00.000Z",
        currentVersion: {
          id: "v1",
          originalFilename: "Bank statement — Jul 2026.pdf",
          mimeType: "application/pdf",
          byteSize: 240000,
        },
      },
    ],
    _count: { documents: 1, jobs: jobs.length },
  };
}

export function getDemoJobDetail(id: string) {
  const job = DEMO_JOBS.find((j) => j.id === id) ?? DEMO_JOBS[0]!;
  return {
    ...job,
    description:
      "Demo fallback job — transition controls and comments work against live API when seeded.",
    createdBy: { id: "m", name: "Priya Sharma" },
    comments: [
      {
        id: "c1",
        body: "Pulled 2A/2B — ITC variance of ₹12,480 needs client invoice copies.",
        createdAt: "2026-08-06T09:00:00.000Z",
        author: { id: "e", name: "Aman Verma", role: "EMPLOYEE" },
      },
    ],
    statusHistory: [
      {
        id: "h1",
        fromStatus: null,
        toStatus: "ASSIGNED",
        note: "Created",
        createdAt: "2026-08-01T08:00:00.000Z",
        changedBy: { id: "m", name: "Priya Sharma" },
      },
      {
        id: "h2",
        fromStatus: "ASSIGNED",
        toStatus: job.status,
        note: null,
        createdAt: "2026-08-02T08:00:00.000Z",
        changedBy: { id: "e", name: "Aman Verma" },
      },
    ],
    documents: [],
  };
}

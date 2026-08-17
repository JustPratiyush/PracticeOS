import "dotenv/config";
import {
  PrismaClient,
  Role,
  JobStatus,
  JobPriority,
  DocumentStatus,
  KnowledgeStatus,
  ActivityType,
} from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  await prisma.notification.deleteMany();
  await prisma.aiMessage.deleteMany();
  await prisma.aiConversation.deleteMany();
  await prisma.activity.deleteMany();
  await prisma.documentChunk.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.jobStatusHistory.deleteMany();
  // Break circular FKs
  await prisma.document.updateMany({ data: { currentVersionId: null } });
  await prisma.knowledgeArticle.updateMany({ data: { currentRevisionId: null } });
  await prisma.documentVersion.deleteMany();
  await prisma.document.deleteMany();
  await prisma.knowledgeRevision.deleteMany();
  await prisma.knowledgeArticle.deleteMany();
  await prisma.job.deleteMany();
  await prisma.clientContact.deleteMany();
  await prisma.client.deleteMany();
  await prisma.session.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash("password123", 10);

  const partner = await prisma.user.create({
    data: {
      email: "partner@demo.firm",
      name: "Rajesh Kuchhal",
      role: Role.PARTNER,
      passwordHash,
    },
  });
  const manager = await prisma.user.create({
    data: {
      email: "manager@demo.firm",
      name: "Priya Sharma",
      role: Role.MANAGER,
      passwordHash,
    },
  });
  const employee = await prisma.user.create({
    data: {
      email: "employee@demo.firm",
      name: "Aman Verma",
      role: Role.EMPLOYEE,
      passwordHash,
    },
  });

  const clientsData = [
    {
      legalName: "Sharma Textiles Private Limited",
      tradeName: "Sharma Textiles",
      pan: "AABCS1234D",
      gstin: "07AABCS1234D1Z5",
      entityType: "Private Limited",
      city: "New Delhi",
      state: "Delhi",
      pincode: "110001",
      primaryEmail: "accounts@sharmatextiles.in",
      primaryPhone: "+91 98100 11111",
      notes: "Monthly GST + annual audit. Prefers WhatsApp for reminders.",
      contact: { name: "Vikram Sharma", roleLabel: "Director", phone: "+91 98100 11111" },
    },
    {
      legalName: "Mehta Trading LLP",
      tradeName: "Mehta Traders",
      pan: "AAEFM9876K",
      gstin: "27AAEFM9876K1Z2",
      entityType: "LLP",
      city: "Mumbai",
      state: "Maharashtra",
      pincode: "400001",
      primaryEmail: "finance@mehtatrading.com",
      primaryPhone: "+91 98200 22222",
      notes: "Import-export; frequent LUT / refund queries.",
      contact: { name: "Ankit Mehta", roleLabel: "Designated Partner", phone: "+91 98200 22222" },
    },
    {
      legalName: "Greenfield Agro Industries Private Limited",
      tradeName: "Greenfield Agro",
      pan: "AADCG4567M",
      gstin: "09AADCG4567M1ZA",
      entityType: "Private Limited",
      city: "Lucknow",
      state: "Uttar Pradesh",
      pincode: "226001",
      primaryEmail: "cfo@greenfieldagro.in",
      primaryPhone: "+91 98390 33333",
      notes: "Composition opted out FY25. TDS on contractors heavy.",
      contact: { name: "Neha Kapoor", roleLabel: "CFO", phone: "+91 98390 33333" },
    },
    {
      legalName: "Aarav Patel",
      tradeName: "Patel Consultancy",
      pan: "BKJPP1122Q",
      gstin: null,
      entityType: "Individual",
      city: "Ahmedabad",
      state: "Gujarat",
      pincode: "380001",
      primaryEmail: "aarav.patel@gmail.com",
      primaryPhone: "+91 98765 44444",
      notes: "ITR + Form 16C for rented office. High-net-worth individual.",
      contact: { name: "Aarav Patel", roleLabel: "Owner", phone: "+91 98765 44444" },
    },
    {
      legalName: "Nova Soft Technologies Private Limited",
      tradeName: "NovaSoft",
      pan: "AABCN7788P",
      gstin: "29AABCN7788P1ZU",
      entityType: "Private Limited",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560001",
      primaryEmail: "legal@novasoft.io",
      primaryPhone: "+91 99001 55555",
      notes: "ESOP valuation + ROC annual filing. Startup India registered.",
      contact: { name: "Sneha Iyer", roleLabel: "Company Secretary", phone: "+91 99001 55555" },
    },
    {
      legalName: "Singh & Sons Jewellers",
      tradeName: "Singh Jewellers",
      pan: "AAHFS3344R",
      gstin: "07AAHFS3344R1Z8",
      entityType: "Partnership",
      city: "New Delhi",
      state: "Delhi",
      pincode: "110006",
      primaryEmail: "books@singhjewellers.in",
      primaryPhone: "+91 98111 66666",
      notes: "Gold jewellery; GST + income tax. Cash sales reconciliation careful.",
      contact: { name: "Harpreet Singh", roleLabel: "Partner", phone: "+91 98111 66666" },
    },
    {
      legalName: "Horizon Logistics Private Limited",
      tradeName: "Horizon Logistics",
      pan: "AADCH2211B",
      gstin: "06AADCH2211B1Z3",
      entityType: "Private Limited",
      city: "Gurugram",
      state: "Haryana",
      pincode: "122001",
      primaryEmail: "accounts@horizonlogistics.in",
      primaryPhone: "+91 98120 77777",
      notes: "E-way bill heavy; GSTR-1 mismatches common.",
      contact: { name: "Ritu Malhotra", roleLabel: "Accounts Head", phone: "+91 98120 77777" },
    },
  ];

  const clients = [];
  for (const c of clientsData) {
    const { contact, ...rest } = c;
    const client = await prisma.client.create({
      data: {
        ...rest,
        addressLine1: "Sample Address Line 1",
        createdById: manager.id,
        contacts: {
          create: {
            name: contact.name,
            phone: contact.phone,
            roleLabel: contact.roleLabel,
            isPrimary: true,
            email: rest.primaryEmail,
          },
        },
      },
    });
    clients.push(client);
    await prisma.activity.create({
      data: {
        type: ActivityType.CLIENT_CREATED,
        actorId: manager.id,
        clientId: client.id,
        metadata: JSON.stringify({ legalName: client.legalName }),
      },
    });
  }

  const day = (offset: number) => {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + offset);
    return d;
  };

  type JobSeed = {
    clientIdx: number;
    title: string;
    jobType: string;
    periodLabel: string;
    status: JobStatus;
    priority: JobPriority;
    dueOffset: number;
    assigneeId: string | null;
    description: string;
  };

  const jobSeeds: JobSeed[] = [
    {
      clientIdx: 0,
      title: "GSTR-3B July 2026",
      jobType: "GST_RETURN",
      periodLabel: "Jul 2026",
      status: JobStatus.IN_PROGRESS,
      priority: JobPriority.HIGH,
      dueOffset: 5,
      assigneeId: employee.id,
      description: "Reconcile 2A/2B; check ITC on capital goods.",
    },
    {
      clientIdx: 0,
      title: "Statutory Audit FY 2025-26",
      jobType: "AUDIT",
      periodLabel: "FY 2025-26",
      status: JobStatus.ASSIGNED,
      priority: JobPriority.MEDIUM,
      dueOffset: 40,
      assigneeId: employee.id,
      description: "Planning meeting done; awaiting fixed asset register.",
    },
    {
      clientIdx: 1,
      title: "GST Refund — Export LUT",
      jobType: "GST_RETURN",
      periodLabel: "Q1 FY26",
      status: JobStatus.WAITING_ON_CLIENT,
      priority: JobPriority.URGENT,
      dueOffset: -2,
      assigneeId: employee.id,
      description: "Need shipping bills and FIRC copies from client.",
    },
    {
      clientIdx: 2,
      title: "TDS Return Q1 FY 2026-27",
      jobType: "TDS",
      periodLabel: "Q1 FY26-27",
      status: JobStatus.IN_REVIEW,
      priority: JobPriority.HIGH,
      dueOffset: 3,
      assigneeId: employee.id,
      description: "26Q prepared; Manager review of contractor TDS rates.",
    },
    {
      clientIdx: 3,
      title: "ITR AY 2026-27",
      jobType: "ITR",
      periodLabel: "AY 2026-27",
      status: JobStatus.DRAFT,
      priority: JobPriority.MEDIUM,
      dueOffset: 60,
      assigneeId: null,
      description: "Collect Form 16 and capital gains statements.",
    },
    {
      clientIdx: 4,
      title: "AOC-4 / MGT-7 FY25",
      jobType: "ROC",
      periodLabel: "FY 2024-25",
      status: JobStatus.COMPLETED,
      priority: JobPriority.MEDIUM,
      dueOffset: -10,
      assigneeId: employee.id,
      description: "Forms filed; acknowledgment saved.",
    },
    {
      clientIdx: 5,
      title: "GSTR-1 June 2026",
      jobType: "GST_RETURN",
      periodLabel: "Jun 2026",
      status: JobStatus.DELIVERED,
      priority: JobPriority.LOW,
      dueOffset: -20,
      assigneeId: employee.id,
      description: "Filed and client notified.",
    },
    {
      clientIdx: 6,
      title: "E-way bill mismatch review",
      jobType: "OTHER",
      periodLabel: "Jul 2026",
      status: JobStatus.IN_PROGRESS,
      priority: JobPriority.HIGH,
      dueOffset: 2,
      assigneeId: employee.id,
      description: "Match GSTR-1 B2B invoices with e-way portal dumps.",
    },
    {
      clientIdx: 4,
      title: "ESOP valuation memo",
      jobType: "OTHER",
      periodLabel: "FY 2025-26",
      status: JobStatus.ASSIGNED,
      priority: JobPriority.MEDIUM,
      dueOffset: 15,
      assigneeId: manager.id,
      description: "Coordinate with registered valuer; draft tax memo.",
    },
  ];

  const jobs = [];
  for (const js of jobSeeds) {
    const client = clients[js.clientIdx]!;
    const completedAt =
      js.status === JobStatus.COMPLETED || js.status === JobStatus.DELIVERED
        ? day(-5)
        : null;
    const deliveredAt = js.status === JobStatus.DELIVERED ? day(-3) : null;

    const job = await prisma.job.create({
      data: {
        clientId: client.id,
        title: js.title,
        jobType: js.jobType,
        periodLabel: js.periodLabel,
        status: js.status,
        priority: js.priority,
        dueDate: day(js.dueOffset),
        description: js.description,
        assigneeId: js.assigneeId,
        createdById: manager.id,
        completedAt,
        deliveredAt,
      },
    });
    jobs.push(job);

    await prisma.jobStatusHistory.create({
      data: {
        jobId: job.id,
        fromStatus: null,
        toStatus: js.status === JobStatus.DRAFT ? JobStatus.DRAFT : JobStatus.DRAFT,
        changedById: manager.id,
        note: "Created",
      },
    });
    if (js.status !== JobStatus.DRAFT) {
      await prisma.jobStatusHistory.create({
        data: {
          jobId: job.id,
          fromStatus: JobStatus.DRAFT,
          toStatus: js.status,
          changedById: manager.id,
          note: "Seeded current status",
        },
      });
    }

    await prisma.activity.create({
      data: {
        type: ActivityType.JOB_CREATED,
        actorId: manager.id,
        clientId: client.id,
        jobId: job.id,
        metadata: JSON.stringify({ title: job.title, status: job.status }),
      },
    });

    if (js.assigneeId === employee.id) {
      await prisma.notification.create({
        data: {
          userId: employee.id,
          type: "JOB_ASSIGNED",
          title: `Assigned: ${job.title}`,
          body: `${client.legalName}`,
          href: `/app/jobs/${job.id}`,
          metadata: JSON.stringify({ jobId: job.id }),
        },
      });
    }
  }

  await prisma.comment.create({
    data: {
      jobId: jobs[2]!.id,
      authorId: employee.id,
      body: "Followed up with Ankit for shipping bills — promised by Friday.",
    },
  });
  await prisma.comment.create({
    data: {
      jobId: jobs[3]!.id,
      authorId: manager.id,
      body: "Please double-check Section 194C vs 194J classification before I approve.",
    },
  });

  // Documents with fake metadata / chunks
  const docSpecs = [
    {
      clientIdx: 0,
      jobIdx: 0,
      title: "Purchase register July 2026.xlsx",
      filename: "purchase-register-jul2026.xlsx",
      mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      text: "Sharma Textiles purchase register July 2026. ITC claimed INR 4,85,200. Inward supplies from Delhi and Haryana vendors. PAN AABCS1234D GSTIN 07AABCS1234D1Z5.",
    },
    {
      clientIdx: 0,
      jobIdx: 1,
      title: "Trial balance 31-Mar-2026.pdf",
      filename: "TB-FY25-26.pdf",
      mime: "application/pdf",
      text: "Trial balance Sharma Textiles Pvt Ltd as on 31 March 2026. Fixed assets gross block 2.4 Cr. Inventory 68 Lakh. Contingent liability note on sales tax appeal.",
    },
    {
      clientIdx: 1,
      jobIdx: 2,
      title: "Export invoices Q1.pdf",
      filename: "export-invoices-q1.pdf",
      mime: "application/pdf",
      text: "Mehta Trading LLP export invoices under LUT. Zero-rated supplies INR 1.2 Cr. Shipping bill numbers SB/2026/4411 to SB/2026/4490. GSTIN 27AAEFM9876K1Z2.",
    },
    {
      clientIdx: 2,
      jobIdx: 3,
      title: "Contractor TDS worksheet.xlsx",
      filename: "tds-contractors-q1.xlsx",
      mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      text: "Greenfield Agro TDS on contractors Q1. Section 194C payments. Deductee PANs and challan mapping for Form 26Q.",
    },
    {
      clientIdx: 6,
      jobIdx: 7,
      title: "E-way vs GSTR-1 mismatch.csv",
      filename: "eway-mismatch.csv",
      mime: "text/csv",
      text: "Horizon Logistics e-way bill vs GSTR-1 B2B mismatch list July 2026. 14 invoices missing in GSTR-1. Party GSTINs and invoice values attached.",
    },
  ];

  for (const ds of docSpecs) {
    const client = clients[ds.clientIdx]!;
    const job = jobs[ds.jobIdx]!;
    const doc = await prisma.document.create({
      data: {
        clientId: client.id,
        jobId: job.id,
        title: ds.title,
        status: DocumentStatus.READY,
        uploadedById: employee.id,
        searchText: `${ds.title} ${ds.text}`,
      },
    });
    const version = await prisma.documentVersion.create({
      data: {
        documentId: doc.id,
        versionNumber: 1,
        storageKey: `uploads/seed/${ds.filename}`,
        mimeType: ds.mime,
        byteSize: ds.text.length * 12,
        originalFilename: ds.filename,
        extractedText: ds.text,
        extractedMeta: JSON.stringify({
          companyName: client.legalName,
          pan: client.pan,
          gstin: client.gstin,
          documentKind: "other",
          confidence: 0.8,
        }),
        createdById: employee.id,
      },
    });
    await prisma.document.update({
      where: { id: doc.id },
      data: { currentVersionId: version.id },
    });
    await prisma.documentChunk.create({
      data: {
        sourceType: "DOCUMENT_VERSION",
        documentVersionId: version.id,
        clientId: client.id,
        jobId: job.id,
        chunkIndex: 0,
        content: ds.text,
        tokenCount: Math.ceil(ds.text.length / 4),
        embeddingModel: "none",
      },
    });
    await prisma.activity.create({
      data: {
        type: ActivityType.DOCUMENT_UPLOADED,
        actorId: employee.id,
        clientId: client.id,
        jobId: job.id,
        metadata: JSON.stringify({ documentId: doc.id, title: ds.title }),
      },
    });
  }

  // Knowledge articles
  const kbPublished = await prisma.knowledgeArticle.create({
    data: {
      title: "GSTR-3B ITC reconciliation checklist",
      status: KnowledgeStatus.PUBLISHED,
      tags: JSON.stringify(["GST", "GSTR-3B", "ITC"]),
      createdById: manager.id,
      reviewedById: partner.id,
      reviewedAt: day(-30),
      publishedAt: day(-30),
      searchText:
        "GSTR-3B ITC reconciliation checklist 2A 2B ineligible credit Rule 42 43",
    },
  });
  const kbPubRev = await prisma.knowledgeRevision.create({
    data: {
      articleId: kbPublished.id,
      revisionNumber: 1,
      summary: "Step-by-step ITC recon before filing GSTR-3B.",
      bodyMarkdown: `# GSTR-3B ITC checklist

1. Download GSTR-2B for the period.
2. Match purchase register vendor-wise; flag missing invoices.
3. Reverse ineligible ITC (motor vehicles, food, personal use) under Sec 17(5).
4. Apply Rule 42/43 for common credits if applicable.
5. Document working paper in client workspace before Manager review.

**Pitfall:** Do not claim ITC on invoices where supplier has not filed GSTR-1.`,
      checklist: JSON.stringify([
        "Download 2B",
        "Match purchase register",
        "Flag Sec 17(5)",
        "Rule 42/43 if needed",
        "Attach working paper",
      ]),
      createdById: manager.id,
    },
  });
  await prisma.knowledgeArticle.update({
    where: { id: kbPublished.id },
    data: { currentRevisionId: kbPubRev.id },
  });
  await prisma.documentChunk.create({
    data: {
      sourceType: "KNOWLEDGE_REVISION",
      knowledgeRevisionId: kbPubRev.id,
      chunkIndex: 0,
      content: kbPubRev.bodyMarkdown,
      embeddingModel: "none",
    },
  });

  const kbDraft = await prisma.knowledgeArticle.create({
    data: {
      title: "Export refund under LUT — document pack",
      status: KnowledgeStatus.DRAFT,
      sourceJobId: jobs[2]!.id,
      clientId: clients[1]!.id,
      tags: JSON.stringify(["GST", "Refund", "Export"]),
      createdById: employee.id,
      searchText: "Export refund LUT shipping bill FIRC RFD-01",
    },
  });
  const kbDraftRev = await prisma.knowledgeRevision.create({
    data: {
      articleId: kbDraft.id,
      revisionNumber: 1,
      summary: "Documents needed for LUT export refund claims.",
      bodyMarkdown: `# Export refund pack (LUT)

Collect: shipping bills, export invoices, FIRC/BRC, GSTR-3B evidence of zero-rated supplies, and RFD-01 draft workings.

Escalate if shipping bill date falls outside the relevant tax period.`,
      createdById: employee.id,
    },
  });
  await prisma.knowledgeArticle.update({
    where: { id: kbDraft.id },
    data: { currentRevisionId: kbDraftRev.id },
  });

  const kbReview = await prisma.knowledgeArticle.create({
    data: {
      title: "TDS 194C vs 194J quick guide",
      status: KnowledgeStatus.PENDING_REVIEW,
      sourceJobId: jobs[3]!.id,
      clientId: clients[2]!.id,
      tags: JSON.stringify(["TDS", "194C", "194J"]),
      createdById: employee.id,
      searchText: "TDS 194C contractors 194J professional fees classification",
    },
  });
  const kbReviewRev = await prisma.knowledgeRevision.create({
    data: {
      articleId: kbReview.id,
      revisionNumber: 1,
      summary: "When to use 194C vs 194J for contractor vs professional payments.",
      bodyMarkdown: `# 194C vs 194J

- **194C**: Contractual work / labour (manufacturing, logistics, civil).
- **194J**: Professional / technical services (CA, legal, consulting, IT design).

If the agreement is for pure professional advice with no labour component, prefer 194J. Ambiguous cases: escalate to Manager with contract extract.`,
      createdById: employee.id,
    },
  });
  await prisma.knowledgeArticle.update({
    where: { id: kbReview.id },
    data: { currentRevisionId: kbReviewRev.id },
  });
  await prisma.notification.create({
    data: {
      userId: manager.id,
      type: "KNOWLEDGE_REVIEW_REQUESTED",
      title: "Knowledge review requested",
      body: kbReview.title,
      href: `/app/knowledge/${kbReview.id}`,
      metadata: JSON.stringify({ articleId: kbReview.id }),
    },
  });

  const kbSop = await prisma.knowledgeArticle.create({
    data: {
      title: "Client onboarding — PAN/GSTIN master",
      status: KnowledgeStatus.PUBLISHED,
      tags: JSON.stringify(["SOP", "Onboarding"]),
      createdById: partner.id,
      reviewedById: partner.id,
      reviewedAt: day(-60),
      publishedAt: day(-60),
      searchText: "Client onboarding PAN GSTIN master data SOP",
    },
  });
  const kbSopRev = await prisma.knowledgeRevision.create({
    data: {
      articleId: kbSop.id,
      revisionNumber: 1,
      summary: "Mandatory fields when creating a client workspace.",
      bodyMarkdown: `# Client onboarding SOP

1. Collect PAN (mandatory for most entities) and GSTIN if registered.
2. Capture legal name exactly as on PAN.
3. Add primary contact + phone.
4. Upload prior-year returns into Documents.
5. Create first Job before closing the intake call.`,
      createdById: partner.id,
    },
  });
  await prisma.knowledgeArticle.update({
    where: { id: kbSop.id },
    data: { currentRevisionId: kbSopRev.id },
  });
  await prisma.documentChunk.create({
    data: {
      sourceType: "KNOWLEDGE_REVISION",
      knowledgeRevisionId: kbSopRev.id,
      chunkIndex: 0,
      content: kbSopRev.bodyMarkdown,
      embeddingModel: "none",
    },
  });

  console.log("Seed complete.");
  console.log("Demo logins (password: password123):");
  console.log("  partner@demo.firm  (Partner)");
  console.log("  manager@demo.firm  (Manager)");
  console.log("  employee@demo.firm (Employee)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

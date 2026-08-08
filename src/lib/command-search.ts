export type SearchGroupKey = "clients" | "jobs" | "documents" | "knowledge";

export type SearchResultItem = {
  id: string;
  title: string;
  subtitle?: string;
  href: string;
};

export type SearchResults = Record<SearchGroupKey, SearchResultItem[]>;

export const SEARCH_GROUP_LABELS: Record<SearchGroupKey, string> = {
  clients: "Clients",
  jobs: "Jobs",
  documents: "Documents",
  knowledge: "Knowledge",
};

export const EMPTY_SEARCH_RESULTS: SearchResults = {
  clients: [],
  jobs: [],
  documents: [],
  knowledge: [],
};

/** Demo fallback when `/api/search` is unavailable. */
export function getMockSearchResults(query: string): SearchResults {
  const q = query.trim().toLowerCase();
  if (!q) return EMPTY_SEARCH_RESULTS;

  const all: SearchResults = {
    clients: [
      {
        id: "c1",
        title: "ABC Trading Pvt Ltd",
        subtitle: "PAN AABCA1234D · GSTIN 27AABCA1234D1Z5",
        href: "/app/clients/c1",
      },
      {
        id: "c2",
        title: "Sharma Textiles",
        subtitle: "PAN AADFS9988K",
        href: "/app/clients/c2",
      },
      {
        id: "c3",
        title: "Northwind Advisors LLP",
        subtitle: "PAN AAFN9981P",
        href: "/app/clients/c3",
      },
    ],
    jobs: [
      {
        id: "j1",
        title: "GST Return — Jul 2026",
        subtitle: "ABC Trading · In progress",
        href: "/app/jobs/j1",
      },
      {
        id: "j2",
        title: "ITR AY 2025-26",
        subtitle: "Sharma Textiles · Waiting on client",
        href: "/app/jobs/j2",
      },
      {
        id: "j3",
        title: "Tax audit — FY 2025-26",
        subtitle: "Northwind · Assigned",
        href: "/app/jobs/j3",
      },
    ],
    documents: [
      {
        id: "d1",
        title: "Bank statement — Jul 2026.pdf",
        subtitle: "ABC Trading",
        href: "/app/clients/c1",
      },
      {
        id: "d2",
        title: "Form 26AS.pdf",
        subtitle: "Sharma Textiles",
        href: "/app/clients/c2",
      },
    ],
    knowledge: [
      {
        id: "k1",
        title: "GST late fee SOP",
        subtitle: "Published · Compliance",
        href: "/app/knowledge/k1",
      },
      {
        id: "k2",
        title: "ITR checklist — individuals",
        subtitle: "Published · Income tax",
        href: "/app/knowledge/k2",
      },
    ],
  };

  const filter = (items: SearchResultItem[]) =>
    items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle?.toLowerCase().includes(q),
    );

  return {
    clients: filter(all.clients),
    jobs: filter(all.jobs),
    documents: filter(all.documents),
    knowledge: filter(all.knowledge),
  };
}

export function flattenSearchResults(results: SearchResults): SearchResultItem[] {
  return [
    ...results.clients,
    ...results.jobs,
    ...results.documents,
    ...results.knowledge,
  ];
}

export function normalizeApiSearchResponse(data: unknown, query: string): SearchResults {
  if (!data || typeof data !== "object") {
    return getMockSearchResults(query);
  }

  const results = (data as { results?: Record<string, unknown[]> }).results;
  if (!results) return getMockSearchResults(query);

  const mapClients = (items: unknown[] = []) =>
    items.map((raw) => {
      const item = raw as {
        id: string;
        legalName?: string;
        title?: string;
        pan?: string;
        gstin?: string;
      };
      return {
        id: item.id,
        title: item.legalName ?? item.title ?? "Client",
        subtitle: [item.pan, item.gstin].filter(Boolean).join(" · ") || undefined,
        href: `/app/clients/${item.id}`,
      };
    });

  const mapJobs = (items: unknown[] = []) =>
    items.map((raw) => {
      const item = raw as {
        id: string;
        title?: string;
        status?: string;
        clientId?: string;
      };
      return {
        id: item.id,
        title: item.title ?? "Job",
        subtitle: item.status?.replaceAll("_", " "),
        href: `/app/jobs/${item.id}`,
      };
    });

  const mapDocuments = (items: unknown[] = []) =>
    items.map((raw) => {
      const item = raw as {
        id: string;
        title?: string;
        clientId?: string;
      };
      return {
        id: item.id,
        title: item.title ?? "Document",
        subtitle: item.clientId ? `Client ${item.clientId.slice(0, 8)}` : undefined,
        href: item.clientId
          ? `/app/clients/${item.clientId}`
          : `/app/documents/${item.id}`,
      };
    });

  const mapKnowledge = (items: unknown[] = []) =>
    items.map((raw) => {
      const item = raw as {
        id: string;
        title?: string;
        tags?: string[];
      };
      return {
        id: item.id,
        title: item.title ?? "Article",
        subtitle: item.tags?.length ? item.tags.join(", ") : undefined,
        href: `/app/knowledge/${item.id}`,
      };
    });

  return {
    clients: mapClients(results.clients),
    jobs: mapJobs(results.jobs),
    documents: mapDocuments(results.documents),
    knowledge: mapKnowledge(results.knowledge),
  };
}

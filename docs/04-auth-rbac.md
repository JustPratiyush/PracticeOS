# 04 — Authentication & RBAC

## 1. Decision

**Better Auth** with email/password and cookie sessions, integrated with Next.js App Router and Prisma adapter.

Rejected for MVP: Auth.js (next-auth) — either works; Better Auth is the locked choice for fewer provider abstractions and simpler email/password + session model. Do not switch without updating this doc.

Client (external) login is **out of scope**.

## 2. Roles

| Role | Intent |
|------|--------|
| `PARTNER` | Full access; user admin; knowledge publish; archive clients |
| `MANAGER` | Full operational access; user invite; knowledge publish; assign jobs |
| `EMPLOYEE` | Work assigned clients/jobs; upload docs; use copilot; propose knowledge |

For MVP, Partner and Manager share nearly identical permissions; Partner is reserved for future partner-only settings (billing, firm config).

## 3. Permission matrix

| Capability | Partner | Manager | Employee |
|------------|---------|---------|----------|
| View all clients | ✓ | ✓ | Assigned only* |
| Create/edit clients | ✓ | ✓ | ✗ |
| Archive clients | ✓ | ✓ | ✗ |
| Create jobs | ✓ | ✓ | ✗ |
| Assign jobs | ✓ | ✓ | ✗ |
| Change job status (own) | ✓ | ✓ | ✓ (own jobs) |
| Change job status (any) | ✓ | ✓ | ✗ |
| Comment on accessible jobs | ✓ | ✓ | ✓ |
| Upload docs to accessible clients/jobs | ✓ | ✓ | ✓ |
| Delete/archive docs | ✓ | ✓ | Own uploads only |
| Use AI copilot on accessible scope | ✓ | ✓ | ✓ |
| Propose knowledge | ✓ | ✓ | ✓ |
| Publish/reject knowledge | ✓ | ✓ | ✗ |
| Invite/deactivate users | ✓ | ✓ | ✗ |
| Change roles | ✓ | ✓ | ✗ |
| View audit/activity firm-wide | ✓ | ✓ | Client/job scoped |

\* **Assigned only:** Client is visible if there exists a non-cancelled job with `assigneeId = currentUser`, or the employee is explicitly granted access (MVP: job assignment is the grant). Documents and conversations inherit client visibility.

## 4. Auth flows

### 4.1 Bootstrap (first user)

1. Seed script creates the first Partner from env (`BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD`) **or** a one-time setup page when `User` count is 0.  
2. Prefer seed in production deploy docs; disable public sign-up.

### 4.2 Invite

1. Manager/Partner creates invite (email + role).  
2. Better Auth invitation or custom token stored hashed with expiry (7 days).  
3. Invitee sets password and lands in app.  
4. Activity: `USER_INVITED`.

Public self-registration is **disabled**.

### 4.3 Session

- HTTP-only secure cookies.  
- Session lifetime: 14 days sliding (configurable).  
- Logout clears session server-side.

### 4.4 Password policy (MVP)

- Minimum 10 characters.  
- No complexity theater beyond length for MVP; add breach checks later if needed.

## 5. Enforcement layers

1. **UI** — hide unauthorized actions (buttons/routes).  
2. **API** — every route calls `requireUser()` then `assertPermission(...)`.  
3. **Query scoping** — repositories for Employee role always filter by assignment.

Never trust client-sent `clientId` without a visibility check.

Example rule (pseudocode):

```ts
async function assertCanAccessClient(user: User, clientId: string) {
  if (user.role === 'PARTNER' || user.role === 'MANAGER') return;
  const ok = await db.job.findFirst({
    where: {
      clientId,
      assigneeId: user.id,
      status: { not: 'CANCELLED' },
      archivedAt: null,
    },
  });
  if (!ok) throw new ForbiddenError();
}
```

## 6. Route protection

| Area | Access |
|------|--------|
| `/login`, `/invite/*` | Public |
| `/setup` | Only if zero users |
| All `/app/*` | Authenticated |
| `/app/settings/users` | Partner, Manager |
| `/app/knowledge/review` | Partner, Manager |

Middleware validates session existence; authorization remains in server loaders/actions.

## 7. Audit events

Write `Activity` rows for:

- Role changes  
- User invite / deactivate  
- Knowledge publish / reject  
- Client archive  

Failed logins: log at infrastructure/auth layer (no PII beyond email); rate-limit login attempts.

## 8. Security notes

- CSRF: framework defaults + SameSite cookies.  
- XSS: React escaping; sanitize any markdown render (knowledge body).  
- IDOR: primary risk — always scope by role.  
- File download URLs: short-lived signed R2 URLs; never public buckets.

## 9. Acceptance criteria

1. Unauthenticated users cannot access `/app`.  
2. Employee cannot fetch another client’s documents via API.  
3. Employee cannot publish knowledge.  
4. Manager can invite an employee who can then log in.  
5. Deactivated user sessions are rejected.

## Changelog

- 2026-08-07: Initial auth & RBAC design; Better Auth locked.

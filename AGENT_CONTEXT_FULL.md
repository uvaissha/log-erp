# 🧠 LOGISTICS ERP — COMPLETE MASTER AGENT CONTEXT
> Version: Full System (Phases 1–8)
> Drop this file into the ROOT of your project repo.
> Commit it to Git. Reference it at the start of EVERY agent task.
> This is the single source of truth for the entire system.

---

## ⚠️ AGENT PRIME DIRECTIVE

Before writing a single line of code:
1. Read this ENTIRE document from top to bottom
2. Never deviate from any pattern, rule, or decision defined here
3. If a task conflicts with anything here — STOP and ask for clarification
4. Every file goes in the exact location defined in Section 5
5. Every module follows the exact 4-layer pattern in Section 6
6. Every business rule in Section 9 is NON-NEGOTIABLE

---

## SECTION 1 — SYSTEM OVERVIEW

### What this system is
A Port-to-Door Logistics ERP SaaS platform. It manages the complete lifecycle
of a freight shipment:
  Port Arrival → Customs Clearance → Transport Delivery →
  Container Return → Invoicing → Payment → Job Closure

### One-liner per department
- **Job Initiation**: Create the master record, upload documents, get a Job ID
- **Clearing Dept**: Validate documents, enter duty/port charges, approve clearance
- **Transport Dept**: Assign driver + vehicle, dispatch, confirm delivery
- **Returns**: Track empty container return, inspect condition, calculate penalties
- **Finance**: Generate invoice from all charges, track payments, close job

### Core business constraint (repeat this to yourself)
One Job = One Shipment (MVP).
A job CANNOT be closed unless:
  ✅ Container delivered to customer
  ✅ Container physically returned to port/yard
  ✅ Invoice fully paid (balance = zero)
Missing even ONE condition = job stays open. Return a 400 listing which failed.

---

## SECTION 2 — ARCHITECTURE (LOCKED — NEVER CHANGE)

### Style
Modular Monolith. One Node.js process. One PostgreSQL database.
Do NOT suggest microservices, event buses, or separate services for any phase.
Internal modules communicate via direct function calls, never HTTP.

### Tech Stack
| Concern         | Choice                            | Why locked                              |
|-----------------|-----------------------------------|-----------------------------------------|
| Language        | TypeScript (strict: true)         | Catches status/money bugs at compile    |
| Runtime         | Node.js 20+                       | LTS, ecosystem                          |
| Framework       | Express.js                        | Minimal, well understood                |
| ORM             | Prisma                            | Type-safe queries, migration tracking   |
| Database        | PostgreSQL 15+                    | ACID, enums, JSON columns               |
| Validation      | Zod                               | Runtime + compile-time safety           |
| Auth            | JWT (jsonwebtoken) + bcryptjs     | Stateless, role payload in token        |
| File Storage    | AWS S3 (or compatible)            | Documents stored as URLs in DB          |
| Cache/Queue     | Redis + BullMQ                    | Phase 7 only — not in MVP               |
| Frontend        | React + Vite + TailwindCSS        | Fast build, utility-first styling       |
| HTTP Client     | React Query (TanStack Query v5)   | API state, caching, refetch             |
| Routing (FE)    | React Router v6                   | Protected routes per role               |

### Multi-Tenancy
Strategy: Row-level tenancy.
Every business table has a `tenantId UUID NOT NULL` column.
Every query MUST include `tenantId` in the WHERE clause.
BaseRepository auto-injects tenantId — developers never pass it manually.
Missing tenantId on any query = data leak = catastrophic bug.

### Money Rule (ABSOLUTE)
Store ALL monetary values as INTEGER CENTS (fils for AED).
AED 1,050.75 → stored as integer 105075.
NEVER use float, NEVER use Decimal type in application logic.
ONLY convert at the HTTP response layer: `(cents / 100).toFixed(2)`
Addition in cents: 105075 + 50000 = 155075 ✅
Addition as float: 1050.75 + 500.00 = 1550.7499999... ❌

### Soft Deletes
Applies to: `users`, `jobs` tables only.
Column: `deletedAt DateTime?`
Never call `prisma.job.delete()` or `prisma.user.delete()`.
Always: `prisma.job.update({ data: { deletedAt: new Date() } })`
Every list query on these tables must include `where: { deletedAt: null }`.

### Audit Logging Rule
After EVERY status change, assignment, financial action → call AuditService.log().
Audit rows are INSERT-ONLY. No updates, no deletes, no soft deletes.
AuditService failures must NOT block the business operation.
Wrap AuditService.log() in try/catch. On failure: console.error only.

---

## SECTION 3 — COMPLETE JOB STATUS FLOW

```
CREATED
  ↓ (document uploaded + submitted)
PENDING_CLEARANCE
  ↓ (clearing staff opens the case)
UNDER_CLEARANCE
  ↓ (all docs verified, charges entered, approved)
CLEARED
  ↓ (transport job created with driver + vehicle)
READY_FOR_DISPATCH
  ↓ (truck leaves depot)
DISPATCHED
  ↓ (driver confirms pickup at port)
IN_TRANSIT
  ↓ (driver confirms delivery at customer)
DELIVERED
  ↓ (return tracking record created)
RETURN_PENDING
  ↓ (return truck dispatched)
RETURN_IN_TRANSIT
  ↓ (container checked in at yard/port)
RETURNED
  ↓ (finance generates invoice — SYSTEM SET)
INVOICED
  ↓ (full payment received — SYSTEM SET)
PAID
  ↓ (all 3 closure conditions confirmed — SYSTEM SET)
CLOSED

Any non-terminal status → CANCELLED  (Admin only)
```

### Terminal statuses (zero further transitions)
`CLOSED`, `CANCELLED`

### System-set statuses (NEVER set by user action directly)
`INVOICED` → set when finance calls generate invoice endpoint
`PAID`     → set when invoice.balanceCents reaches exactly 0
`CLOSED`   → set when StatusEngine.canClose() returns true

### Allowed transitions map
```typescript
const ALLOWED: Record<JobStatus, JobStatus[]> = {
  CREATED:            ['PENDING_CLEARANCE', 'CANCELLED'],
  PENDING_CLEARANCE:  ['UNDER_CLEARANCE', 'CANCELLED'],
  UNDER_CLEARANCE:    ['CLEARED', 'PENDING_CLEARANCE', 'CANCELLED'],
  CLEARED:            ['READY_FOR_DISPATCH', 'CANCELLED'],
  READY_FOR_DISPATCH: ['DISPATCHED', 'CANCELLED'],
  DISPATCHED:         ['IN_TRANSIT', 'CANCELLED'],
  IN_TRANSIT:         ['DELIVERED', 'CANCELLED'],
  DELIVERED:          ['RETURN_PENDING'],
  RETURN_PENDING:     ['RETURN_IN_TRANSIT'],
  RETURN_IN_TRANSIT:  ['RETURNED'],
  RETURNED:           ['INVOICED'],
  INVOICED:           ['PAID'],
  PAID:               ['CLOSED'],
  CLOSED:             [],
  CANCELLED:          [],
}
```

---

## SECTION 4 — COMPLETE DATABASE SCHEMA

### Enums (Postgres native — never use plain strings)
```prisma
enum Role {
  ADMIN CLEARING_STAFF TRANSPORT_STAFF FINANCE_STAFF CUSTOMER
}
enum JobStatus {
  CREATED PENDING_CLEARANCE UNDER_CLEARANCE CLEARED
  READY_FOR_DISPATCH DISPATCHED IN_TRANSIT DELIVERED
  RETURN_PENDING RETURN_IN_TRANSIT RETURNED
  INVOICED PAID CLOSED CANCELLED
}
enum DocumentType {
  BILL_OF_LADING COMMERCIAL_INVOICE PACKING_LIST
  CUSTOMS_DECLARATION CERTIFICATE_OF_ORIGIN OTHER
}
enum TransportJobType    { DELIVERY RETURN }
enum TransportJobStatus  { SCHEDULED DISPATCHED IN_TRANSIT COMPLETED CANCELLED }
enum ContainerSize       { TWENTY_FT FORTY_FT FORTY_FT_HC }
enum ContainerType       { DRY REEFER OPEN_TOP FLAT_RACK }
enum ContainerCondition  { CLEAN DAMAGED DETAINED }
enum PenaltyType         { DETENTION DAMAGE DEMURRAGE }
enum PaymentMethod       { BANK_TRANSFER CASH CHEQUE ONLINE }
enum InvoiceStatus       { DRAFT SENT PARTIALLY_PAID PAID OVERDUE CANCELLED }
```

### All Tables
```
tenants          — SaaS top-level isolation. slug = subdomain key.
users            — tenantId + email unique per tenant. Soft delete.
jobs             — Master record. jobNumber = JOB-YYYY-NNNNN. Soft delete.
shipments        — 1-to-1 with job. blNumber indexed.
containers       — Reusable physical box. containerNumber unique per tenant.
job_containers   — Junction: job ↔ container. Holds returnDeadline.
documents        — Many per job. fileUrl = S3 URL. isVerified tracked.
clearing_details — 1-to-1 with job. All 5 charge types in cents.
drivers          — Physical person. Separate from users table.
vehicles         — Truck/trailer. plateNumber unique per tenant.
transport_jobs   — Type = DELIVERY or RETURN. Many per job.
return_tracking  — 1-to-1 with job. detentionDays auto-calculated on return.
penalties        — Many per return_tracking. DETENTION/DAMAGE/DEMURRAGE.
invoices         — 1-to-1 with job. balanceCents tracked live.
payments         — Many per invoice. Partial payments supported.
audit_logs       — Insert-only. No updatedAt. No deletedAt.
job_sequences    — Per-tenant per-year counter for job numbers.
```

### Key Relationships
```
Job (1)  ──→ (1)    Shipment
Job (1)  ──→ (*)    JobContainer ──→ (1) Container
Job (1)  ──→ (*)    Document
Job (1)  ──→ (1)    ClearingDetail
Job (1)  ──→ (*)    TransportJob ──→ (1) Driver, (1) Vehicle
Job (1)  ──→ (1)    ReturnTracking ──→ (*) Penalty
Job (1)  ──→ (1)    Invoice ──→ (*) Payment
Invoice  ──→ (*)    Penalty  (penalties included in invoice)
```

### Critical Index List
```
(tenantId)                        — every table
(tenantId, status)                — jobs
(tenantId, jobNumber)             — jobs (unique)
(tenantId, blNumber)              — shipments
(tenantId, containerNumber)       — containers (unique)
(tenantId, returnDeadline)        — return_tracking
(tenantId, driverId)              — transport_jobs
(tenantId, status) on transport   — transport_jobs
(tenantId, invoiceNumber)         — invoices (unique)
(tenantId, entityType, entityId)  — audit_logs
(tenantId, userId)                — audit_logs
(tenantId, createdAt)             — audit_logs
```

---

## SECTION 5 — COMPLETE FOLDER STRUCTURE

```
logistics-erp/
│
├── AGENT_CONTEXT.md                  ← THIS FILE (always in root)
│
├── backend/
│   ├── src/
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   │   ├── auth.controller.ts
│   │   │   │   ├── auth.service.ts
│   │   │   │   ├── auth.repository.ts
│   │   │   │   ├── auth.routes.ts
│   │   │   │   └── auth.schema.ts
│   │   │   ├── jobs/
│   │   │   │   ├── job.controller.ts
│   │   │   │   ├── job.service.ts
│   │   │   │   ├── job.repository.ts
│   │   │   │   ├── job.routes.ts
│   │   │   │   └── job.schema.ts
│   │   │   ├── clearing/
│   │   │   │   ├── clearing.controller.ts
│   │   │   │   ├── clearing.service.ts
│   │   │   │   ├── clearing.repository.ts
│   │   │   │   ├── clearing.routes.ts
│   │   │   │   └── clearing.schema.ts
│   │   │   ├── transport/
│   │   │   │   ├── transport.controller.ts
│   │   │   │   ├── transport.service.ts
│   │   │   │   ├── transport.repository.ts
│   │   │   │   ├── transport.routes.ts
│   │   │   │   └── transport.schema.ts
│   │   │   ├── returns/
│   │   │   │   ├── return.controller.ts
│   │   │   │   ├── return.service.ts
│   │   │   │   ├── return.repository.ts
│   │   │   │   ├── return.routes.ts
│   │   │   │   └── return.schema.ts
│   │   │   └── finance/
│   │   │       ├── finance.controller.ts
│   │   │       ├── finance.service.ts
│   │   │       ├── finance.repository.ts
│   │   │       ├── finance.routes.ts
│   │   │       └── finance.schema.ts
│   │   │
│   │   ├── shared/
│   │   │   ├── db/
│   │   │   │   ├── prisma.client.ts       ← Singleton Prisma instance
│   │   │   │   └── base.repository.ts     ← Abstract base with tenantId
│   │   │   ├── middleware/
│   │   │   │   ├── auth.middleware.ts      ← JWT verify → sets req.user
│   │   │   │   ├── role.guard.ts           ← requireRoles(...) factory
│   │   │   │   └── error.middleware.ts     ← Global handler (last middleware)
│   │   │   ├── services/
│   │   │   │   ├── status.engine.ts        ← ALL transition logic here
│   │   │   │   ├── audit.service.ts        ← Insert-only audit writer
│   │   │   │   ├── storage.service.ts      ← S3 upload/presign URLs
│   │   │   │   └── notification.service.ts ← Email alerts (Phase 7)
│   │   │   └── errors/
│   │   │       └── app.error.ts            ← AppError + factories
│   │   │
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   ├── seed.ts                     ← Seed admin user + tenant
│   │   │   └── migrations/
│   │   │
│   │   ├── app.ts                          ← Express app setup
│   │   └── server.ts                       ← Bootstrap entry point
│   │
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example
│   └── Dockerfile
│
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── auth/
│   │   │   │   ├── LoginPage.tsx
│   │   │   │   └── ChangePasswordPage.tsx
│   │   │   ├── admin/
│   │   │   │   ├── AdminDashboard.tsx
│   │   │   │   ├── UsersPage.tsx
│   │   │   │   └── AuditLogsPage.tsx
│   │   │   ├── jobs/
│   │   │   │   ├── JobsListPage.tsx
│   │   │   │   ├── JobDetailPage.tsx
│   │   │   │   ├── CreateJobPage.tsx
│   │   │   │   └── JobTimelinePage.tsx
│   │   │   ├── clearing/
│   │   │   │   ├── ClearingDashboard.tsx
│   │   │   │   └── ClearingJobDetail.tsx
│   │   │   ├── transport/
│   │   │   │   ├── TransportDashboard.tsx
│   │   │   │   ├── AssignDriverPage.tsx
│   │   │   │   └── DriversPage.tsx
│   │   │   ├── returns/
│   │   │   │   ├── ReturnsDashboard.tsx
│   │   │   │   └── ReturnDetailPage.tsx
│   │   │   └── finance/
│   │   │       ├── FinanceDashboard.tsx
│   │   │       ├── InvoiceDetailPage.tsx
│   │   │       └── PaymentsPage.tsx
│   │   ├── components/
│   │   │   ├── ui/
│   │   │   │   ├── StatusBadge.tsx         ← Color-coded job status
│   │   │   │   ├── JobCard.tsx
│   │   │   │   ├── Timeline.tsx
│   │   │   │   ├── DataTable.tsx
│   │   │   │   ├── Modal.tsx
│   │   │   │   └── PageHeader.tsx
│   │   │   └── layout/
│   │   │       ├── AppLayout.tsx           ← Sidebar + header shell
│   │   │       ├── Sidebar.tsx             ← Role-filtered nav links
│   │   │       └── ProtectedRoute.tsx      ← Role guard wrapper
│   │   ├── hooks/
│   │   │   ├── useAuth.ts
│   │   │   ├── useJobs.ts
│   │   │   └── usePermissions.ts
│   │   ├── lib/
│   │   │   ├── api.ts                      ← Axios instance with JWT header
│   │   │   └── utils.ts                    ← formatCents(), formatDate() etc.
│   │   ├── store/
│   │   │   └── auth.store.ts               ← Zustand auth state
│   │   └── App.tsx
│   ├── package.json
│   └── vite.config.ts
│
├── docker-compose.yml
├── docker-compose.prod.yml
└── .github/
    └── workflows/
        └── ci.yml
```

---

## SECTION 6 — THE 4-LAYER MODULE PATTERN (MANDATORY FOR ALL MODULES)

### Layer 1 — schema.ts (Zod only)
```
- Zod schemas for every request body
- Export TypeScript types via z.infer<>
- Zero business logic
- Zero DB calls
- Pure shape definitions only
```

### Layer 2 — repository.ts (Prisma only)
```
- Extends BaseRepository
- ONLY layer that calls this.db (Prisma)
- Every where clause uses this.tenantFilter()
- findById() MUST throw NotFoundError if record missing
- Never contains IF/business logic
- Methods: findById, findMany, create, update, softDelete
```

### Layer 3 — service.ts (Brain — all logic here)
```
- Receives tenantId in constructor
- Instantiates its own repository internally
- ALL business rules, validations, orchestration
- Calls StatusEngine.validateTransition() before every status change
- Calls AuditService.log() after every important action
- Uses prisma.$transaction() for multi-table atomic writes
- NEVER imports Request or Response from express
- NEVER touches req or res
```

### Layer 4 — controller.ts + routes.ts (HTTP only)
```
controller:
  - Parse request with Zod schema (.parse throws automatically)
  - Extract tenantId + userId from req.user (never from body)
  - Call one service method
  - Return JSON response
  - Max ~15 lines per method
  - Zero business logic

routes:
  - Apply authenticate middleware on every route
  - Apply requireRoles() where needed
  - Wire URL → controller method
  - All routes prefixed /api/v1/{module}
```

---

## SECTION 7 — ALL SHARED SERVICE CONTRACTS

### prisma.client.ts
```typescript
// Singleton. Import this everywhere instead of new PrismaClient()
import { prisma } from '../shared/db/prisma.client'
```

### base.repository.ts
```typescript
abstract class BaseRepository {
  protected tenantId: string          // injected in constructor
  protected db = prisma               // singleton

  // Build WHERE clause with tenantId + deletedAt guard
  protected tenantFilter(extra = {}) {
    return { tenantId: this.tenantId, deletedAt: null, ...extra }
  }

  // Wrap multi-table writes in a transaction
  protected async withTransaction<T>(fn: (tx) => Promise<T>): Promise<T>
}
```

### status.engine.ts
```typescript
class StatusEngine {
  // Throws BadRequestError if transition is illegal
  static validateTransition(current: JobStatus, next: JobStatus, isSystem = false): void

  // Returns { canClose: boolean, reasons: string[] }
  static canClose(params: {
    isDelivered: boolean
    isContainerReturned: boolean
    isFullyPaid: boolean
  }): { canClose: boolean; reasons: string[] }

  // Human-readable label for UI
  static getStatusLabel(status: JobStatus): string
}
```

### audit.service.ts
```typescript
class AuditService {
  // Fire and forget. Wrap call site in try/catch.
  static async log(params: {
    tenantId: string
    userId: string
    entityType: 'Job' | 'Invoice' | 'TransportJob' | 'ReturnTracking' | 'ClearingDetail' | 'Payment'
    entityId: string
    action: string     // e.g. 'STATUS_CHANGED' | 'DRIVER_ASSIGNED' | 'PAYMENT_RECORDED'
    oldValue?: Record<string, unknown>
    newValue?: Record<string, unknown>
    ipAddress?: string
  }): Promise<void>
}
```

### storage.service.ts
```typescript
class StorageService {
  // Upload buffer to S3, return public URL
  static async upload(file: Buffer, filename: string, mimeType: string): Promise<string>

  // Generate presigned URL for direct browser upload
  static async getPresignedUrl(key: string): Promise<string>
}
```

### app.error.ts factories
```typescript
throw NotFoundError('Job JOB-2024-00142')   // 404
throw ForbiddenError('Access denied')        // 403
throw BadRequestError('Invalid transition')  // 400
throw ConflictError('Duplicate BL number')   // 409
throw UnauthorizedError()                    // 401
```

---

## SECTION 8 — ROLE → PERMISSION MAP

```
ADMIN           — Everything. User management. Audit logs. Cancel any job.
CLEARING_STAFF  — Create jobs. Upload + verify docs. Enter charges. Approve clearance.
TRANSPORT_STAFF — Assign drivers/vehicles. Dispatch. Confirm delivery. Return actions.
FINANCE_STAFF   — Generate invoices. Record payments. Add penalties. View reports.
CUSTOMER        — Read-only: own jobs, own invoices. Upload their own documents.
```

### Route guard pattern
```typescript
router.post('/', authenticate, requireRoles('ADMIN', 'CLEARING_STAFF'), ctrl.create)
router.get('/',  authenticate, ctrl.list)   // All authenticated roles
```

---

## SECTION 9 — BUSINESS RULES (NON-NEGOTIABLE)

### R1 — Job Closure (3 conditions, all required)
```
Job.status can only reach CLOSED when:
  1. Job.status has passed through DELIVERED
  2. ReturnTracking.actualReturnedAt IS NOT NULL
  3. Invoice.balanceCents === 0
Enforcement: StatusEngine.canClose(). Called before setting CLOSED.
```

### R2 — Money (absolute)
```
All DB money columns: INTEGER (cents)
All service-layer math: integer arithmetic only
All API responses: { amountDisplay: (cents/100).toFixed(2), currency: 'AED' }
```

### R3 — Tenant isolation
```
Every Prisma query includes tenantId in WHERE.
BaseRepository.tenantFilter() enforces this automatically.
Never write a raw query without tenantId.
```

### R4 — Soft deletes
```
Jobs and Users: never hard delete. Set deletedAt = new Date().
Every findMany on jobs/users: where { deletedAt: null }.
```

### R5 — Status transitions
```
All job status changes go through StatusEngine.validateTransition().
Never do: prisma.job.update({ data: { status: 'CLEARED' } }) without calling engine first.
```

### R6 — Audit trail
```
After every: status change, driver assignment, invoice generation, payment recording
→ call AuditService.log() with oldValue and newValue snapshots.
```

### R7 — Transactions
```
Any operation touching more than one table uses prisma.$transaction().
Examples: createJob (job + shipment + containers), recordPayment (payment + invoice balance update).
```

### R8 — Container return rules
```
On return completion (RETURNED status):
  a. Calculate detentionDays = Math.max(0, daysBetween(returnDeadline, now))
  b. If detentionDays > 0 → auto-create Penalty { type: DETENTION, daysOverdue: detentionDays }
  c. If condition = DAMAGED → reject unless a DAMAGE penalty already exists
  d. Set ReturnTracking.actualReturnedAt = new Date()
  e. Set ReturnTracking.isOverdue = detentionDays > 0
```

### R9 — Invoice rules
```
Invoice total = clearingChargesCents + transportChargesCents + penaltiesCents + otherChargesCents + taxCents
balanceCents = totalCents - paidCents (recalculated on every payment)
When balanceCents reaches 0 → system sets job status to PAID automatically
Invoice cannot be generated until job.status = RETURNED
```

### R10 — Document rules
```
All required document types must be uploaded before clearing can be APPROVED:
  Required: BILL_OF_LADING, COMMERCIAL_INVOICE, PACKING_LIST, CUSTOMS_DECLARATION
Each must have isVerified = true before clearance approval.
Clearing approval must check this and throw BadRequestError listing missing docs.
```

### R11 — Partial payments
```
One invoice can receive multiple payments.
Each payment reduces invoice.balanceCents.
When balanceCents hits 0 → invoice.status = PAID → job.status = PAID (system set).
Never allow a payment that would make balanceCents negative.
```

### R12 — Job number generation
```
Format: JOB-{YEAR}-{NNNNN} e.g. JOB-2024-00142
Use job_sequences table with atomic upsert increment.
Sequence resets per year per tenant.
```

---

## SECTION 10 — COMPLETE API ROUTE MAP

### Auth — /api/v1/auth
```
POST   /register            Body: { email, password, firstName, lastName, role, tenantId }  [ADMIN]
POST   /login               Body: { email, password }  → { token, user }  [PUBLIC]
GET    /me                  → current user from JWT  [ALL]
PATCH  /change-password     Body: { currentPassword, newPassword }  [ALL]
POST   /refresh             Body: { token }  → { token }  [ALL]
```

### Jobs — /api/v1/jobs
```
POST   /                    Create job + shipment + containers  [ADMIN, CLEARING]
GET    /                    List jobs. Query: ?status=&page=&limit=&customerId=  [ALL]
GET    /:jobId              Full job detail with all relations  [ALL]
PATCH  /:jobId/status       Body: { status, notes }  [ADMIN, CLEARING, TRANSPORT]
POST   /:jobId/documents    Multipart upload  [ADMIN, CLEARING, CUSTOMER]
GET    /:jobId/timeline     Audit log entries for this job  [ALL]
PATCH  /:jobId/cancel       Body: { reason }  [ADMIN only]
```

### Clearing — /api/v1/clearing
```
POST   /jobs/:jobId/start           Transition to UNDER_CLEARANCE  [CLEARING]
PATCH  /jobs/:jobId/charges         Body: { customsDuty, portCharges, agentFees, inspectionFees, otherCharges } (all cents)  [CLEARING]
PATCH  /jobs/:jobId/approve         Validates all required docs verified → CLEARED  [CLEARING]
GET    /jobs/:jobId                 Get clearing detail for job  [CLEARING, ADMIN]
PATCH  /documents/:docId/verify     Mark document as verified  [CLEARING]
```

### Transport — /api/v1/transport
```
POST   /jobs/:jobId/assign              Body: { driverId, vehicleId, scheduledAt, origin, destination }  [TRANSPORT]
PATCH  /transport-jobs/:id/dispatch     Transition to DISPATCHED  [TRANSPORT]
PATCH  /transport-jobs/:id/in-transit   Transition to IN_TRANSIT  [TRANSPORT]
PATCH  /transport-jobs/:id/deliver      Transition to DELIVERED  [TRANSPORT]
GET    /drivers                         List active drivers  [TRANSPORT, ADMIN]
GET    /vehicles                        List active vehicles  [TRANSPORT, ADMIN]
GET    /drivers/:driverId/jobs          All transport jobs for a driver  [TRANSPORT, ADMIN]
POST   /drivers                         Create driver  [ADMIN]
POST   /vehicles                        Create vehicle  [ADMIN]
```

### Returns — /api/v1/returns
```
POST   /jobs/:jobId/initiate    Create return tracking + RETURN_PENDING  [TRANSPORT]
PATCH  /jobs/:jobId/dispatch    Assign return driver/vehicle + RETURN_IN_TRANSIT  [TRANSPORT]
PATCH  /jobs/:jobId/complete    Body: { condition, conditionNotes }  → auto-calc detention → RETURNED  [TRANSPORT]
GET    /jobs/:jobId             Get return tracking detail  [ALL]
GET    /overdue                 List containers past return deadline  [TRANSPORT, ADMIN]
POST   /jobs/:jobId/penalty     Body: { type, amountCents, reason }  [TRANSPORT, ADMIN]
```

### Finance — /api/v1/finance
```
POST   /jobs/:jobId/invoice          Generate invoice from all charges  [FINANCE]
GET    /invoices/:invoiceId          Invoice detail with payments  [FINANCE, ADMIN]
PATCH  /invoices/:invoiceId/send     Mark invoice as SENT (update sentAt)  [FINANCE]
POST   /invoices/:invoiceId/payments Body: { amountCents, method, referenceNumber, paidAt, notes }  [FINANCE]
GET    /invoices/:invoiceId/payments List all payments for invoice  [FINANCE, ADMIN]
GET    /invoices/outstanding         All unpaid/partially paid invoices  [FINANCE, ADMIN]
GET    /reports/summary              Revenue, outstanding, paid totals  [FINANCE, ADMIN]
```

---

## SECTION 11 — FRONTEND SPECIFICATIONS

### Auth flow
```
1. User visits / → redirected to /login if no token
2. POST /api/v1/auth/login → store JWT in localStorage as 'erp_token'
3. Decode JWT to get { userId, tenantId, role }
4. Store in Zustand auth store
5. Redirect to role-based dashboard:
   ADMIN          → /admin/dashboard
   CLEARING_STAFF → /clearing/dashboard
   TRANSPORT_STAFF→ /transport/dashboard
   FINANCE_STAFF  → /finance/dashboard
   CUSTOMER       → /jobs
```

### Axios instance (lib/api.ts)
```typescript
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL })
// Interceptor: attach JWT header on every request
api.interceptors.request.use(config => {
  const token = localStorage.getItem('erp_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})
// Interceptor: redirect to /login on 401
api.interceptors.response.use(null, error => {
  if (error.response?.status === 401) window.location.href = '/login'
  return Promise.reject(error)
})
```

### Key UI components
```
StatusBadge       — Maps JobStatus → color. CREATED=gray, IN_TRANSIT=blue,
                    DELIVERED=green, RETURNED=teal, PAID=purple, CLOSED=emerald,
                    CANCELLED=red.
Timeline          — Vertical list of audit log entries. Icon per action type.
DataTable         — Sortable, paginated table. Accepts columns config + data.
Modal             — Reusable dialog. Accepts title + children + onClose.
PageHeader        — Title + breadcrumb + optional action button.
```

### Role-filtered sidebar nav
```
ADMIN:           Dashboard, All Jobs, Users, Audit Logs, Reports
CLEARING_STAFF:  Dashboard, Jobs Queue, Documents
TRANSPORT_STAFF: Dashboard, Jobs Queue, Drivers, Vehicles, Returns
FINANCE_STAFF:   Dashboard, Invoices, Payments, Reports
CUSTOMER:        My Jobs, My Invoices
```

### Money display helper
```typescript
// Always use this. Never display raw cents.
export const formatCents = (cents: number, currency = 'AED') =>
  `${currency} ${(cents / 100).toFixed(2)}`
```

---

## SECTION 12 — ENVIRONMENT VARIABLES

### backend/.env.example
```env
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://postgres:password@localhost:5432/logistics_erp
JWT_SECRET=your-super-secret-jwt-key-min-32-chars
JWT_EXPIRES_IN=24h
AWS_ACCESS_KEY_ID=your-key
AWS_SECRET_ACCESS_KEY=your-secret
AWS_REGION=me-south-1
AWS_S3_BUCKET=logistics-erp-documents
REDIS_URL=redis://localhost:6379
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASS=your-sendgrid-key
```

### frontend/.env.example
```env
VITE_API_URL=http://localhost:3000/api/v1
```

---

## SECTION 13 — DOCKER & DEPLOYMENT

### docker-compose.yml (local development)
```yaml
version: '3.9'
services:
  db:
    image: postgres:15
    environment:
      POSTGRES_DB: logistics_erp
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: password
    ports: ['5432:5432']
    volumes: ['pgdata:/var/lib/postgresql/data']

  redis:
    image: redis:7-alpine
    ports: ['6379:6379']

  backend:
    build: ./backend
    ports: ['3000:3000']
    environment:
      DATABASE_URL: postgresql://postgres:password@db:5432/logistics_erp
      REDIS_URL: redis://redis:6379
    depends_on: [db, redis]
    volumes: ['./backend:/app', '/app/node_modules']

  frontend:
    build: ./frontend
    ports: ['5173:5173']
    environment:
      VITE_API_URL: http://localhost:3000/api/v1
    depends_on: [backend]

volumes:
  pgdata:
```

### Dockerfile (backend)
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate
RUN npm run build
EXPOSE 3000
CMD ["node", "dist/server.js"]
```

### CI/CD (.github/workflows/ci.yml) — key steps
```yaml
- Run: npm ci
- Run: npx prisma generate
- Run: npm run build
- Run: npm test
- Run: npx prisma migrate deploy   (production only)
- Deploy to: Railway / Render (MVP) → AWS ECS (production)
```

---

## SECTION 14 — PHASE-BY-PHASE BUILD ORDER

```
Phase 5A: Shared infrastructure     → prisma.client, base.repository, app.error,
                                       status.engine, audit.service, auth.middleware,
                                       role.guard, error.middleware, app.ts, server.ts
Phase 5B: Auth module               → register, login, me, change-password
Phase 5C: Jobs module               → full CRUD + status + documents + timeline
Phase 5D: Clearing module           → start, charges, approve, verify-doc
Phase 5E: Transport module          → assign, dispatch, deliver, drivers, vehicles
Phase 5F: Returns module            → initiate, dispatch, complete, overdue, penalty
Phase 5G: Finance module            → invoice, send, payment, outstanding, reports
Phase 6A: Frontend shell            → Vite setup, Tailwind, routing, auth store,
                                       api.ts, AppLayout, Sidebar, ProtectedRoute
Phase 6B: Auth pages                → LoginPage, ChangePasswordPage
Phase 6C: Jobs pages                → JobsList, JobDetail, CreateJob, Timeline
Phase 6D: Clearing pages            → ClearingDashboard, ClearingJobDetail
Phase 6E: Transport pages           → TransportDashboard, AssignDriver, Drivers
Phase 6F: Returns pages             → ReturnsDashboard, ReturnDetail
Phase 6G: Finance pages             → FinanceDashboard, InvoiceDetail, Payments
Phase 7A: Audit log viewer          → AuditLogsPage with filters
Phase 7B: Notifications             → Email alerts on status changes (Nodemailer)
Phase 7C: Overdue alerts            → Cron job: scan return_tracking for overdue
Phase 7D: Reports                   → Revenue summary, outstanding invoices
Phase 8A: Docker local              → docker-compose up works end to end
Phase 8B: Production deploy         → Railway or Render with managed Postgres
Phase 8C: CI/CD pipeline            → GitHub Actions: test → build → deploy
```

---

## SECTION 15 — STEP-BY-STEP ANTIGRAVITY PROMPTS

Use these prompts IN ORDER. Paste one at a time into Antigravity Agent Manager.
Wait for the agent to complete and verify before pasting the next.
Always start every prompt with the phrase shown — it forces context loading.

---

### PROMPT 1 — Project Initialization
```
Read AGENT_CONTEXT.md from the project root completely before starting.

Initialize the backend project:
1. Create backend/ folder
2. Run: npm init -y
3. Install dependencies:
   npm install express prisma @prisma/client zod bcryptjs jsonwebtoken dotenv morgan helmet cors express-async-errors
   npm install -D typescript ts-node nodemon @types/express @types/bcryptjs @types/jsonwebtoken @types/node @types/morgan @types/cors
4. Create tsconfig.json with strict: true, target ES2020, outDir dist, rootDir src
5. Create backend/.env.example with all variables from Section 12
6. Create backend/.env copying from .env.example with real local values
7. Run: npx prisma init
8. Create the full folder structure from Section 5 (empty files are fine for now)
9. Create nodemon.json: { "watch": ["src"], "ext": "ts", "exec": "ts-node src/server.ts" }
10. Add scripts to package.json: dev, build, start, db:migrate, db:generate, db:seed, db:studio
Do not write any module code yet. Only project scaffolding.
```

---

### PROMPT 2 — Prisma Schema
```
Read AGENT_CONTEXT.md completely before starting.

Write the complete Prisma schema in backend/src/prisma/schema.prisma.
Include ALL of the following from Section 4:
- All enums exactly as listed
- All 16 tables with correct field types
- All foreign key relationships from Section 4
- All @@index directives from the index list in Section 4
- All @@unique constraints mentioned
- All @@map("snake_case") directives for every model
- Money columns as Int (never Decimal or Float)
- deletedAt DateTime? on users and jobs only
- createdAt DateTime @default(now()) and updatedAt DateTime @updatedAt on all except audit_logs
- audit_logs has only createdAt (no updatedAt, no deletedAt)

After writing the schema:
- Run: npx prisma migrate dev --name init
- Run: npx prisma generate
- Confirm migration succeeds with no errors
```

---

### PROMPT 3 — Shared Infrastructure
```
Read AGENT_CONTEXT.md completely before starting.

Implement ALL shared infrastructure files. Follow Section 7 contracts exactly.

Files to create:

1. src/shared/db/prisma.client.ts
   - Singleton PrismaClient instance
   - Use globalThis trick to prevent hot-reload duplicates
   - Enable query logging in development only

2. src/shared/errors/app.error.ts
   - AppError class: message, statusCode, code
   - Export: NotFoundError, ForbiddenError, BadRequestError, ConflictError, UnauthorizedError factories

3. src/shared/middleware/error.middleware.ts
   - Handle ZodError → 400 with field-level errors array
   - Handle AppError → correct status code
   - Handle unknown errors → 500 (never expose stack in production)

4. src/shared/middleware/auth.middleware.ts
   - Verify Bearer JWT from Authorization header
   - Decode payload: { userId, tenantId, role, email }
   - Set req.user with AuthUser type
   - Extend Express Request interface globally

5. src/shared/middleware/role.guard.ts
   - requireRoles(...Role[]) factory function
   - Throws ForbiddenError if req.user.role not in allowed list

6. src/shared/db/base.repository.ts
   - Abstract class BaseRepository
   - Constructor receives tenantId: string
   - protected db = prisma singleton
   - tenantFilter(extra?) merges tenantId + deletedAt: null
   - withTransaction<T>(fn) wraps prisma.$transaction

7. src/shared/services/status.engine.ts
   - ALLOWED_TRANSITIONS map: exactly as defined in Section 3
   - validateTransition(current, next, isSystem): void — throws BadRequestError
   - canClose(params): { canClose, reasons } — checks all 3 conditions
   - getStatusLabel(status): string — human readable labels

8. src/shared/services/audit.service.ts
   - Static log() method
   - Insert-only to audit_logs table
   - Catch all errors internally, never throw

9. src/app.ts
   - Apply: helmet, cors, express.json, morgan
   - Register all module routers under /api/v1
   - Health check: GET /health
   - Apply errorHandler as LAST middleware
   - Import 'express-async-errors' at top

10. src/server.ts
    - Connect prisma, log success
    - Start Express on PORT from env
    - Graceful shutdown on SIGTERM

Verify: npx tsc --noEmit passes with zero errors.
```

---

### PROMPT 4 — Auth Module
```
Read AGENT_CONTEXT.md completely before starting.

Implement the Auth module following the 4-layer pattern from Section 6 exactly.
Files: src/modules/auth/auth.schema.ts, auth.repository.ts, auth.service.ts,
       auth.controller.ts, auth.routes.ts

Routes (Section 10):
POST /api/v1/auth/register
POST /api/v1/auth/login
GET  /api/v1/auth/me
PATCH /api/v1/auth/change-password

Rules:
- register: ADMIN only (requireRoles). Hash password with bcryptjs 12 rounds.
  Store user with tenantId from req.user.tenantId (admin creates users in their tenant).
- login: Public. Find user by (tenantId from request body OR derive from email lookup).
  Compare bcrypt hash. Return JWT with payload { userId, tenantId, role, email }.
  JWT_SECRET from process.env.JWT_SECRET. Expiry from JWT_EXPIRES_IN.
- me: Return req.user data (from JWT, no DB call needed).
- change-password: Verify currentPassword matches hash, update with new bcrypt hash.
  Call AuditService.log() with action 'PASSWORD_CHANGED'.

Repository:
- findByEmail(email): find user where tenantId matches + email matches + deletedAt null
- create(data): insert user
- updatePassword(userId, hash): update passwordHash field

Zod schemas: validate all inputs. Password min 8 chars. Email format validated.

Verify: npx tsc --noEmit passes.
Test manually: POST /api/v1/auth/login with seeded admin credentials returns token.
```

---

### PROMPT 5 — Jobs Module
```
Read AGENT_CONTEXT.md completely before starting.

Implement the Jobs module following the 4-layer pattern from Section 6.
Files: src/modules/jobs/job.schema.ts, job.repository.ts, job.service.ts,
       job.controller.ts, job.routes.ts

Routes (Section 10): POST /, GET /, GET /:jobId, PATCH /:jobId/status,
                     POST /:jobId/documents, GET /:jobId/timeline, PATCH /:jobId/cancel

Job creation rules (R7, R12 from Section 9):
- Generate jobNumber using job_sequences table: atomic upsert increment,
  format JOB-{YEAR}-{NNNNN} zero-padded to 5 digits
- Create job + shipment + containers in ONE prisma.$transaction()
- Use container upsert: if containerNumber already exists for tenant, link it.
  If new, create it then link via job_containers.
- Initial status: CREATED
- Call AuditService.log() with action 'JOB_CREATED' after transaction

Status update rules:
- Call StatusEngine.validateTransition(current, next) — throws if invalid
- SYSTEM_SET statuses (INVOICED, PAID, CLOSED) cannot be set via this endpoint
- If next = RETURNED: check container damage rule (R8 from Section 9)
- Call AuditService.log() with action 'STATUS_CHANGED', oldValue/newValue

Document upload:
- Accept multipart/form-data with file + documentType
- Upload to S3 via StorageService.upload()
- Save Document record linked to job
- If documentType = required type → check if all required types now present
  → if yes, auto-transition job to PENDING_CLEARANCE

Timeline endpoint:
- Return audit_logs where entityType in ['Job','ClearingDetail','TransportJob',
  'ReturnTracking','Invoice','Payment'] AND entityId matches job or its related records
- Order by createdAt desc

Cancel endpoint:
- ADMIN only
- Set cancelledAt, cancelReason, status = CANCELLED
- Enforce: cannot cancel CLOSED or already CANCELLED job

Repository findById must include ALL relations:
shipment, containers(+container), documents, clearingDetail,
transportJobs(+driver+vehicle), returnTracking(+penalties), invoice(+payments)

Pagination on findMany: page, limit, skip. Return { data, meta: { total, page, totalPages } }

Verify: npx tsc --noEmit passes.
```

---

### PROMPT 6 — Clearing Module
```
Read AGENT_CONTEXT.md completely before starting.

Implement the Clearing module following the 4-layer pattern from Section 6.
Files: src/modules/clearing/clearing.schema.ts, clearing.repository.ts,
       clearing.service.ts, clearing.controller.ts, clearing.routes.ts

Routes (Section 10):
POST  /api/v1/clearing/jobs/:jobId/start
PATCH /api/v1/clearing/jobs/:jobId/charges
PATCH /api/v1/clearing/jobs/:jobId/approve
GET   /api/v1/clearing/jobs/:jobId
PATCH /api/v1/clearing/documents/:docId/verify

Rules:
start:
  - Job must be in PENDING_CLEARANCE (validate or throw BadRequestError)
  - Create ClearingDetail record for job if not exists
  - Call StatusEngine.validateTransition(PENDING_CLEARANCE, UNDER_CLEARANCE)
  - Update job status to UNDER_CLEARANCE
  - Call AuditService.log() action 'CLEARING_STARTED'

charges (all amounts arrive in cents — validate as positive integers):
  - Update clearing_details: customsDuty, portCharges, agentFees,
    inspectionFees, otherCharges
  - Recalculate totalCharges = sum of all five fields
  - Call AuditService.log() action 'CHARGES_UPDATED' with old/new values

approve:
  - Validate job is in UNDER_CLEARANCE
  - Check R10 from Section 9: all 4 required doc types must exist AND isVerified = true
  - If any missing or unverified: throw BadRequestError listing exactly which docs are missing/unverified
  - Call StatusEngine.validateTransition(UNDER_CLEARANCE, CLEARED)
  - Set ClearingDetail.clearedById = req.user.userId, clearedAt = new Date()
  - Update job status to CLEARED
  - Call AuditService.log() action 'CLEARING_APPROVED'

verify document:
  - Set document.isVerified = true, verifiedById, verifiedAt
  - Call AuditService.log() action 'DOCUMENT_VERIFIED'

Repository:
  - findClearingDetail(jobId): get clearing detail for job
  - updateCharges(jobId, data): update charge fields + recalculate total
  - approveClearance(jobId, userId): set clearedById + clearedAt
  - findDocument(docId): get document (must belong to tenant)
  - verifyDocument(docId, userId): set isVerified fields

Verify: npx tsc --noEmit passes.
```

---

### PROMPT 7 — Transport Module
```
Read AGENT_CONTEXT.md completely before starting.

Implement the Transport module following the 4-layer pattern from Section 6.
Files: src/modules/transport/transport.schema.ts, transport.repository.ts,
       transport.service.ts, transport.controller.ts, transport.routes.ts

Routes (Section 10):
POST  /api/v1/transport/jobs/:jobId/assign
PATCH /api/v1/transport/transport-jobs/:id/dispatch
PATCH /api/v1/transport/transport-jobs/:id/in-transit
PATCH /api/v1/transport/transport-jobs/:id/deliver
GET   /api/v1/transport/drivers
GET   /api/v1/transport/vehicles
GET   /api/v1/transport/drivers/:driverId/jobs
POST  /api/v1/transport/drivers
POST  /api/v1/transport/vehicles

Rules:
assign:
  - Job must be in CLEARED status
  - Validate driver and vehicle exist and belong to tenant and are active
  - Create TransportJob: type=DELIVERY, status=SCHEDULED, driverId, vehicleId,
    scheduledAt, origin, destination
  - Call StatusEngine.validateTransition(CLEARED, READY_FOR_DISPATCH)
  - Update job status to READY_FOR_DISPATCH
  - Call AuditService.log() action 'DRIVER_ASSIGNED' with driverId, vehicleId

dispatch:
  - TransportJob must be SCHEDULED
  - Set TransportJob.status = DISPATCHED, dispatchedAt = new Date()
  - Call StatusEngine.validateTransition(READY_FOR_DISPATCH, DISPATCHED) on parent job
  - Update job status to DISPATCHED
  - Call AuditService.log() action 'TRANSPORT_DISPATCHED'

in-transit:
  - Set TransportJob.status = IN_TRANSIT
  - Call StatusEngine.validateTransition(DISPATCHED, IN_TRANSIT) on parent job
  - Update job status to IN_TRANSIT
  - Call AuditService.log() action 'IN_TRANSIT_CONFIRMED'

deliver:
  - Set TransportJob.status = COMPLETED, arrivedAt + completedAt = new Date()
  - Call StatusEngine.validateTransition(IN_TRANSIT, DELIVERED) on parent job
  - Update job status to DELIVERED
  - Call AuditService.log() action 'DELIVERY_CONFIRMED'

Repository:
  - findDriver(driverId): must belong to tenant, isActive true
  - findVehicle(vehicleId): must belong to tenant, isActive true
  - findTransportJob(id): must belong to tenant's job
  - listDrivers(filters): active drivers with optional search
  - listVehicles(filters): active vehicles with optional search
  - createDriver(data) / createVehicle(data)

Verify: npx tsc --noEmit passes.
```

---

### PROMPT 8 — Returns Module
```
Read AGENT_CONTEXT.md completely before starting.

Implement the Returns module following the 4-layer pattern from Section 6.
This is the most complex module. Follow Section 9 Rules R8 exactly.
Files: src/modules/returns/return.schema.ts, return.repository.ts,
       return.service.ts, return.controller.ts, return.routes.ts

Routes (Section 10):
POST  /api/v1/returns/jobs/:jobId/initiate
PATCH /api/v1/returns/jobs/:jobId/dispatch
PATCH /api/v1/returns/jobs/:jobId/complete
GET   /api/v1/returns/jobs/:jobId
GET   /api/v1/returns/overdue
POST  /api/v1/returns/jobs/:jobId/penalty

Rules:
initiate:
  - Job must be in DELIVERED status
  - Get returnDeadline from job_containers record
  - Create ReturnTracking: jobId, returnDeadline, isOverdue: false, detentionDays: 0
  - Create return TransportJob: type=RETURN, status=SCHEDULED
  - Call StatusEngine.validateTransition(DELIVERED, RETURN_PENDING)
  - Update job status to RETURN_PENDING
  - Call AuditService.log() action 'RETURN_INITIATED'

dispatch:
  - Job must be in RETURN_PENDING
  - Assign driverId, vehicleId to the RETURN TransportJob
  - Set return TransportJob.status = DISPATCHED
  - Call StatusEngine.validateTransition(RETURN_PENDING, RETURN_IN_TRANSIT)
  - Update job status to RETURN_IN_TRANSIT
  - Call AuditService.log() action 'RETURN_DISPATCHED'

complete (CRITICAL — R8 from Section 9):
  - Job must be in RETURN_IN_TRANSIT
  - Accept body: { condition: ContainerCondition, conditionNotes?: string }

  Step 1: Calculate detention
    const now = new Date()
    const deadline = returnTracking.returnDeadline
    const diffMs = now.getTime() - deadline.getTime()
    const detentionDays = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)))

  Step 2: Damage check
    If condition = DAMAGED:
      Check if any Penalty with type=DAMAGE exists for this returnTrackingId
      If NOT exists: throw BadRequestError('Container marked DAMAGED. Create a DAMAGE penalty first before completing return.')

  Step 3: Update return tracking
    Set: actualReturnedAt = now, condition, conditionNotes,
         detentionDays, isOverdue = detentionDays > 0

  Step 4: Auto-create detention penalty if needed
    If detentionDays > 0:
      Create Penalty: type=DETENTION, returnTrackingId, daysOverdue=detentionDays,
      amountCents = detentionDays * DETENTION_RATE_PER_DAY_CENTS (use 50000 = AED 500/day default)
      reason = `Late return: ${detentionDays} day(s) overdue`

  Step 5: Status transition
    Call StatusEngine.validateTransition(RETURN_IN_TRANSIT, RETURNED)
    Update job status to RETURNED
    Call AuditService.log() action 'RETURN_COMPLETED' with detentionDays, condition

overdue endpoint:
  - Query return_tracking where returnDeadline < new Date() AND actualReturnedAt IS NULL
  - Include job info, container info, days overdue calculation
  - Return sorted by most overdue first

penalty endpoint (manual penalty creation):
  - Validate type is valid PenaltyType
  - amountCents must be positive integer
  - Create Penalty linked to returnTrackingId
  - Call AuditService.log() action 'PENALTY_CREATED'

Verify: npx tsc --noEmit passes.
```

---

### PROMPT 9 — Finance Module
```
Read AGENT_CONTEXT.md completely before starting.

Implement the Finance module following the 4-layer pattern from Section 6.
Follow Section 9 Rules R9, R11 exactly.
Files: src/modules/finance/finance.schema.ts, finance.repository.ts,
       finance.service.ts, finance.controller.ts, finance.routes.ts

Routes (Section 10):
POST  /api/v1/finance/jobs/:jobId/invoice
GET   /api/v1/finance/invoices/:invoiceId
PATCH /api/v1/finance/invoices/:invoiceId/send
POST  /api/v1/finance/invoices/:invoiceId/payments
GET   /api/v1/finance/invoices/:invoiceId/payments
GET   /api/v1/finance/invoices/outstanding
GET   /api/v1/finance/reports/summary

Rules:
generate invoice:
  - Job must be in RETURNED status (cannot invoice before container is back)
  - No invoice should already exist for this job (throw ConflictError if exists)
  - Fetch all charges:
      clearingChargesCents = clearingDetail.totalCharges
      transportChargesCents = sum of transport costs (use fixed rate or calculate)
      penaltiesCents = sum of all penalties linked to this job's returnTracking
      taxCents = Math.round(subtotal * 0.05)  ← 5% VAT
      totalCents = clearingChargesCents + transportChargesCents + penaltiesCents + otherChargesCents + taxCents
  - Generate invoiceNumber: INV-{YEAR}-{NNNNN} (use same sequence pattern as job numbers)
  - Create Invoice with status=DRAFT, balanceCents=totalCents, paidCents=0
  - Link all existing penalties to this invoice (set penalty.invoiceId)
  - Call StatusEngine.validateTransition(RETURNED, INVOICED) — isSystem=true
  - Update job status to INVOICED
  - Call AuditService.log() action 'INVOICE_GENERATED'

record payment (R11 from Section 9):
  - Fetch invoice, validate it belongs to tenant
  - Validate amountCents > 0
  - Validate amountCents <= invoice.balanceCents (cannot overpay)
  - In ONE prisma.$transaction():
      Create Payment record
      Update invoice: paidCents += amountCents, balanceCents -= amountCents
      If balanceCents reaches 0:
        Set invoice.status = PAID, invoice.paidAt = new Date()
        Call StatusEngine.validateTransition(INVOICED, PAID) — isSystem=true
        Update job status to PAID
        Then check canClose:
          StatusEngine.canClose({ isDelivered: true, isContainerReturned: true, isFullyPaid: true })
          If canClose: set job status to CLOSED, job.closedAt = new Date() — isSystem=true
      Else if paidCents > 0: set invoice.status = PARTIALLY_PAID
  - Call AuditService.log() action 'PAYMENT_RECORDED' with amountCents, balanceCents

outstanding invoices:
  - Return invoices where status IN [DRAFT, SENT, PARTIALLY_PAID, OVERDUE]
  - Include job info, customer info, days since due date

reports/summary:
  - totalRevenue: sum of paidCents across all PAID invoices
  - totalOutstanding: sum of balanceCents across all non-PAID invoices
  - invoiceCount by status
  - All filtered by tenantId

Verify: npx tsc --noEmit passes.
Test the full job lifecycle end to end using the API.
```

---

### PROMPT 10 — Database Seed
```
Read AGENT_CONTEXT.md completely before starting.

Create backend/src/prisma/seed.ts with:

1. Create a default tenant:
   { name: 'Demo Logistics LLC', slug: 'demo', email: 'admin@demo.com' }

2. Create one user per role using bcryptjs hash ('Password123!'):
   - admin@demo.com        role: ADMIN
   - clearing@demo.com     role: CLEARING_STAFF
   - transport@demo.com    role: TRANSPORT_STAFF
   - finance@demo.com      role: FINANCE_STAFF
   - customer@demo.com     role: CUSTOMER

3. Create 2 sample drivers and 2 vehicles for the demo tenant

4. Add seed script to package.json:
   "db:seed": "ts-node src/prisma/seed.ts"

5. Run: npm run db:seed

Verify all users can log in with the credentials.
```

---

### PROMPT 11 — Frontend Shell
```
Read AGENT_CONTEXT.md completely before starting.

Initialize the React frontend and build the application shell.

Setup:
1. Create frontend/ with: npm create vite@latest . -- --template react-ts
2. Install: npm install axios @tanstack/react-query react-router-dom zustand
3. Install: npm install -D tailwindcss postcss autoprefixer
4. Run: npx tailwindcss init -p
5. Configure Tailwind for src/**

Files to create:

src/lib/api.ts
  - Axios instance with baseURL from VITE_API_URL
  - Request interceptor: attach JWT from localStorage ('erp_token')
  - Response interceptor: redirect to /login on 401

src/store/auth.store.ts (Zustand)
  - State: { user: AuthUser | null, token: string | null }
  - Actions: setAuth(user, token), clearAuth()
  - On init: read token from localStorage, decode JWT, populate user

src/lib/utils.ts
  - formatCents(cents, currency='AED'): string  → 'AED 1,050.75'
  - formatDate(date): string
  - getStatusColor(status: JobStatus): TailwindCSS color class string

src/components/layout/AppLayout.tsx
  - Sidebar + top header + main content area
  - Sidebar shows role-filtered nav from Section 11

src/components/layout/Sidebar.tsx
  - Nav links filtered by auth.user.role (Section 11 role nav map)

src/components/layout/ProtectedRoute.tsx
  - Reads auth store
  - If no token: redirect to /login
  - If role not in allowedRoles prop: redirect to /unauthorized
  - Otherwise: render children

src/components/ui/StatusBadge.tsx
  - Maps every JobStatus to a color class (Section 11 status colors)
  - Returns a small colored pill with the status label

src/App.tsx
  - React Router v6 with all routes from Section 5 page list
  - Wrap everything in QueryClientProvider
  - ProtectedRoute around all authenticated pages
  - Role-based dashboard redirects on login

Verify: npm run dev starts with no errors. /login route renders.
```

---

### PROMPT 12 — Auth Pages
```
Read AGENT_CONTEXT.md completely before starting.

Build the Auth pages.

src/pages/auth/LoginPage.tsx:
  - Email + password form
  - POST /auth/login via api.ts
  - On success: store token in localStorage + zustand auth store
  - Redirect to role-based dashboard (Section 11 auth flow)
  - Show error message on invalid credentials
  - Clean, centered card layout using Tailwind

src/pages/auth/ChangePasswordPage.tsx:
  - Current password + new password + confirm new password
  - Validate new === confirm before sending
  - PATCH /auth/change-password
  - Show success toast on completion
```

---

### PROMPT 13 — Jobs Pages
```
Read AGENT_CONTEXT.md completely before starting.

Build the Jobs pages using React Query for all API calls.

src/pages/jobs/JobsListPage.tsx:
  - Table of jobs with columns: Job Number, Status, Customer, BL Number, Created Date
  - StatusBadge component for status column
  - Filters: status dropdown, search by job number
  - Pagination controls
  - 'Create Job' button (visible to ADMIN and CLEARING_STAFF only)
  - Clicking a row navigates to /jobs/:jobId

src/pages/jobs/CreateJobPage.tsx:
  - Multi-step form: Step 1 = Shipment details, Step 2 = Container details
  - All fields from CreateJobSchema
  - POST /jobs on submit
  - Navigate to new job detail on success

src/pages/jobs/JobDetailPage.tsx:
  - Full job information: status, shipment, containers, documents
  - StatusBadge for current status
  - Sections: Shipment Info, Containers, Documents, Clearing, Transport, Return, Invoice
  - Document upload section: file picker + document type selector
  - Link to timeline: /jobs/:jobId/timeline

src/pages/jobs/JobTimelinePage.tsx:
  - Vertical timeline of audit log entries from GET /jobs/:jobId/timeline
  - Icon per action type
  - Timestamp + user name + action description
  - Old value → New value for status changes
```

---

### PROMPT 14 — Department Pages
```
Read AGENT_CONTEXT.md completely before starting.

Build all department-specific pages.

src/pages/clearing/ClearingDashboard.tsx:
  - List of jobs in PENDING_CLEARANCE and UNDER_CLEARANCE status
  - Quick action buttons per row: Start Clearing, View Details

src/pages/clearing/ClearingJobDetail.tsx:
  - Document verification checklist (check/uncheck each required doc)
  - Charges form: 5 input fields (customsDuty, portCharges, agentFees, inspectionFees, otherCharges)
  - All inputs in AED (display) — convert to cents before API call: Math.round(aed * 100)
  - 'Approve Clearance' button — disabled until all docs verified
  - Shows live total charges sum

src/pages/transport/TransportDashboard.tsx:
  - Jobs in CLEARED, READY_FOR_DISPATCH, DISPATCHED, IN_TRANSIT status
  - Status badge + driver name + vehicle plate per row

src/pages/transport/AssignDriverPage.tsx:
  - Driver dropdown (fetched from GET /transport/drivers)
  - Vehicle dropdown (fetched from GET /transport/vehicles)
  - Scheduled date/time picker
  - Origin and destination fields

src/pages/returns/ReturnsDashboard.tsx:
  - Jobs in DELIVERED, RETURN_PENDING, RETURN_IN_TRANSIT
  - Overdue containers panel from GET /returns/overdue (highlighted red)

src/pages/returns/ReturnDetailPage.tsx:
  - Return deadline with days remaining / overdue indicator
  - Container condition selector: CLEAN / DAMAGED / DETAINED
  - If DAMAGED: show 'Add Damage Penalty' form before completing
  - 'Complete Return' button

src/pages/finance/FinanceDashboard.tsx:
  - Outstanding invoices list with balance amounts
  - Summary cards: Total Revenue, Total Outstanding, Invoices count by status
  - Use formatCents() for all money display

src/pages/finance/InvoiceDetailPage.tsx:
  - Invoice breakdown: clearing charges, transport, penalties, tax, total
  - Payment history list
  - 'Record Payment' form: amount, method, reference number
  - Balance remaining indicator

Verify: All pages render without errors. Forms submit correctly.
```

---

### PROMPT 15 — Phase 7: Production Features
```
Read AGENT_CONTEXT.md completely before starting.

Add production features:

1. Overdue container cron job (src/shared/services/cron.service.ts):
   - Run every hour using node-cron
   - Query: return_tracking where returnDeadline < now AND actualReturnedAt IS NULL
   - For each overdue: set isOverdue = true, recalculate detentionDays
   - Log count to console
   - Start this in server.ts after app starts

2. Email notifications (src/shared/services/notification.service.ts):
   - Use Nodemailer with SMTP config from env
   - sendStatusChangeEmail(job, newStatus, customerEmail): send template email
   - sendOverdueAlert(returnTracking, daysOverdue, contactEmail): send alert
   - Call sendStatusChangeEmail from job.service.ts after key status changes:
     DELIVERED, RETURNED, INVOICED

3. Admin Audit Logs page (src/pages/admin/AuditLogsPage.tsx):
   - Table: Timestamp, User, Entity Type, Action, Details
   - Filters: entity type, action, date range
   - Expand row to see oldValue → newValue JSON diff

4. Reports page (src/pages/finance/ReportsPage.tsx):
   - Revenue chart: monthly bars using a simple SVG or recharts
   - Top customers by invoice value
   - Outstanding invoices aging: 0-30 days, 31-60, 60+

Verify all features work end to end.
```

---

### PROMPT 16 — Phase 8: Docker & Deployment
```
Read AGENT_CONTEXT.md completely before starting.

Set up full deployment pipeline:

1. Create docker-compose.yml (Section 13) for local development
   - Services: db (postgres:15), redis (redis:7-alpine), backend, frontend
   - Volumes for postgres data persistence
   - Env vars wired correctly

2. Create backend/Dockerfile (Section 13):
   - FROM node:20-alpine
   - Install deps, generate prisma, build TypeScript
   - CMD node dist/server.js

3. Create frontend/Dockerfile:
   - FROM node:20-alpine for build stage
   - npm run build → dist/
   - FROM nginx:alpine to serve dist/
   - Copy nginx.conf for SPA routing (all routes serve index.html)

4. Create .github/workflows/ci.yml:
   - Trigger: push to main branch
   - Jobs: install, type-check (tsc --noEmit), build
   - On success: deploy to Railway using Railway CLI action

5. Create .env.production.example with production-ready values
   - DATABASE_URL pointing to managed Postgres
   - Strong JWT_SECRET (64 char random)
   - Real S3 bucket and AWS credentials

6. Add to backend package.json:
   "postinstall": "prisma generate"
   This ensures Prisma client is always generated after npm ci in CI/CD

7. Create a DEPLOYMENT.md file documenting:
   - Local setup steps (docker-compose up)
   - Environment variables needed
   - How to run migrations in production (prisma migrate deploy)
   - How to seed production (npm run db:seed)

Verify: docker-compose up --build starts all services with no errors.
Backend health check: GET http://localhost:3000/health returns 200.
Frontend: http://localhost:5173 shows login page.
```

---

## SECTION 16 — VERIFICATION CHECKLIST

After ALL prompts are complete, verify the full system:

```
□ POST /auth/login returns JWT for all 5 seeded users
□ All roles see only their permitted pages in the frontend
□ Create a job → documents upload → clearing approval → transport assign
  → dispatch → deliver — status flows correctly through each step
□ Return flow: initiate → dispatch → complete with DAMAGED condition
  → penalty created → RETURNED status set
□ Finance: generate invoice → record partial payment → record final payment
  → job auto-closes
□ Overdue container appears in /returns/overdue
□ Audit log shows full history of the test job
□ docker-compose up works end to end
□ npx tsc --noEmit returns zero errors across entire codebase
```

---

*This document covers the complete Logistics ERP system — Phases 1 through 8.*
*Architecture sessions: Phase 1 (Entities), Phase 2 (Architecture), Phase 3 (Database),*
*Phase 4 (Backend Patterns), Phase 5 (Modules), Phase 6 (Frontend),*
*Phase 7 (Production), Phase 8 (Deployment).*

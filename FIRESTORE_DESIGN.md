# SafeStride Cloud Firestore Database Design & Backend Integration

**Document Scope:** Day 5 — Public Educational Catalog & Helpline Resource Architecture (Prompts 13 & 14)  
**Project:** SafeStride (IT505)  
**Provisioned Database:** Cloud Firestore (Standard Edition, `(default)` database ID, `europe-west3` Frankfurt, Spark free plan, Production mode, scheduled backups disabled)

---

## 1. Purpose and Scope in the Polyglot Architecture

SafeStride uses a **two-database polyglot architecture** separating relational transactional/audit records from document-oriented public educational content:

1. **PostgreSQL (Supabase with Row-Level Security)** stores:
   - **Private user-owned tables:** `user_profiles`, `emergency_contacts`, `sos_events`, `sos_notifications`, and `pcos_logs`.
   - **Operational, reference, and audit tables:** `verified_sources`, `gbv_indicators`, `gbv_statistics`, `etl_logs`, `ai_model_pricing`, `ai_usage`, and `ai_evaluations`.
2. **Cloud Firestore (Firebase, Production Mode)** stores **curated, read-only public educational catalogs and verified helpline directories** separated from user PII and user-owned records.

**Explicit Exclusions from Firestore:**
- No user PII (names, emails, passwords, user phone numbers, account IDs).
- No `pcos_logs` or personal health tracker entries.
- No `emergency_contacts`, `sos_events`, or `sos_notifications`.
- No authentication tokens, session secrets, or AI telemetry logs.

---

## 2. Firestore Collections Inventory & Application-Level Field Counts

Five top-level collections are defined. Because Cloud Firestore is schema-less, the field counts below represent **application-level document specifications** enforced by TypeScript types and runtime validation in `src/server/lib/firestoreValidation.ts` rather than fixed database columns:

| Collection Name | API Endpoint | Required Fields | Optional Fields | Purpose |
| --- | --- | ---: | ---: | --- |
| `awareness_articles` | `GET /api/resources/awareness` | 14 | 2 | Safety, digital privacy, legal rights, bystander action, financial autonomy guides |
| `self_defence_resources` | `GET /api/resources/self-defence` | 17 | 1 | Situational awareness, verbal boundaries, physical escape principles, safety drills |
| `pcos_resources` | `GET /api/resources/pcos` | 15 | 1 | Evidence-based PCOS educational guides with mandatory medical disclaimers |
| `gbv_support_resources` | `GET /api/resources/gbv-support` | 16 | 1 | Verified GBV crisis organizations, counseling services, legal aid, and shelters |
| `helplines` | `GET /api/resources/helplines` | 17 | 3 | Verified regional/national crisis hotlines with real phone numbers and availability |
| **Combined Specification Total** *(excl. document IDs)* | — | **79** | **8** | — |

---

## 3. Document Structures and Data Types

All five collections share the **14-field base contract** aligned with the existing manually created test document (`awareness_articles/demo_awareness_001`):

### 3.1 Shared Base Fields (14 Required, All 5 Collections)

| Field | Firestore Type | Required | Description & Constraints |
| --- | --- | --- | --- |
| `title` | `string` | Yes | Resource title (1–240 chars) |
| `summary` | `string` | Yes | Concise overview (1–1,000 chars) |
| `content` | `string` | Yes | Full educational body text (1–20,000 chars) |
| `category` | `string` | Yes | Lowercase snake_case category from collection enum |
| `source_name` | `string` | Yes | Verified publishing organization (1–200 chars) |
| `source_url` | `string` | Yes | Canonical `https://` URL (placeholder, local, and numeric-IP hosts rejected) |
| `language` | `string` | Yes | Lowercase BCP-47/ISO language tag (e.g., `en`, `fr`, `es`, `sw`) |
| `tags` | `array<string>` | Yes | 1–20 descriptive keywords (1–60 chars each) |
| `verification_status` | `string` | Yes | Must equal `"verified"` for API eligibility (`"unverified"` / `"pending"` / `"rejected"` excluded) |
| `is_published` | `boolean` | Yes | Must equal `true` for API eligibility |
| `is_synthetic` | `boolean` | Yes | Must equal `false` for API eligibility (`true` records strictly excluded) |
| `created_at` | `timestamp` | Yes | Record creation timestamp (`<= now + 5 minutes`) |
| `updated_at` | `timestamp` | Yes | Last update timestamp (`updated_at >= created_at`, `<= now + 5 minutes`) |
| `last_verified_at` | `timestamp \| null` | Yes | Non-null timestamp of last human/source verification (`<= now + 5 minutes`); `null` excluded |

### 3.2 Collection-Specific Fields

- **`awareness_articles`** *(14 required, 2 optional)*
  - `category`: `personal_safety | digital_safety | legal_rights | bystander_action | financial_autonomy`
  - `key_takeaways` *(optional)*: `array<string>` (1–15 items, `<= 400` chars each)
  - `read_minutes` *(optional)*: `number` (integer `1..120`)
- **`self_defence_resources`** *(17 required, 1 optional)*
  - `category`: `situational_awareness | verbal_boundaries | physical_escape | safety_planning`
  - `skill_level` *(required)*: `beginner | intermediate | all_levels`
  - `steps` *(required)*: `array<string>` (1–15 actionable drill/checklist steps, `<= 500` chars each)
  - `safety_note` *(required)*: `string` (1–1,000 chars)
  - `duration_minutes` *(optional)*: `number` (integer `1..180`)
- **`pcos_resources`** *(15 required, 1 optional)*
  - `category`: `overview | symptoms | diagnosis | nutrition_lifestyle | clinical_care | mental_wellbeing`
  - `medical_disclaimer` *(required)*: `string` (1–1,500 chars)
  - `key_points` *(optional)*: `array<string>` (1–15 items, `<= 400` chars each)
- **`gbv_support_resources`** *(16 required, 1 optional)*
  - `category`: `crisis_support | counseling | legal_aid | medical_shelter | safety_planning`
  - `region` *(required)*: `string` (non-placeholder country/region, 1–160 chars)
  - `support_scope` *(required)*: `string` (1–500 chars)
  - `access_url` *(optional)*: `string` (`https://` URL, non-placeholder/non-IP host; human-verified against `source_url`)
- **`helplines`** *(17 required, 3 optional)*
  - `category`: `national_hotline | sexual_assault_support | domestic_violence | legal_aid | medical_emergency_referral`
  - `country_or_region` *(required)*: `string` (verified non-placeholder country/region, 1–160 chars)
  - `phone_number` *(required)*: `string` (`^[+0-9 ()-]{3,30}$`, 3–20 digits, rejects fictional ranges such as `555-01xx` or `000000`)
  - `availability` *(required)*: `string` (non-placeholder operating hours, e.g., `"24/7"`, 1–120 chars)
  - `is_toll_free` *(optional)*: `boolean`
  - `text_line` *(optional)*: `string` (3–60 chars, must contain 3–20 digits, no URLs or placeholders; human-verified against institutional source)
  - `chat_url` *(optional)*: `string` (`https://` URL, non-placeholder/non-IP host; human-verified against institutional source)

---

## 4. Deterministic Document ID Strategy & Existing Test Document Preservation

- **Collision-Resistant Deterministic Document IDs:**
  - Relying solely on `organization + topic + language` risks collisions whenever the same institution (e.g., WHO or UN Women) publishes multiple guides in the same category and language.
  - Instead, production/ETL document IDs are derived from the **canonical `source_url` + resource/service identity + `language`**:
    ```text
    {source_slug}_{category}_{language}_{sha256_hex16(canonical_source_url + "|" + resource_identity + "|" + language)}
    ```
    where:
    - `canonical_source_url` is lowercase scheme/host with normalized path (stripping tracking query params/trailing slashes).
    - `resource_identity` is the unique guide title/section slug or `(service_name + country_or_region + phone_number)` for helplines.
    - The full ID is normalized to match `^[a-z0-9_-]{3,128}$`.
  - **Benefits:** Two distinct articles or hotlines from the same organization, category, and language produce distinct deterministic IDs; re-running ETL on the same source resource updates the exact same document idempotently without duplicates or overwriting unrelated resources.
- **Preservation of `awareness_articles/demo_awareness_001`:**
  - The manually created test document `demo_awareness_001` (`verification_status: "unverified"`, `is_published: false`, `is_synthetic: true`, `source_url: "https://example.test"`, `last_verified_at: null`) is preserved intact.
  - It is **never overwritten or deleted**, and it is **excluded at three independent layers**:
    1. Firestore query predicates (`is_published == true`, `is_synthetic == false`, `verification_status == 'verified'`).
    2. Runtime document exclusion list (`EXCLUDED_TEST_DOC_IDS`) and cursor filter check.
    3. Runtime URL, flag, and timestamp validation.

---

## 5. Technical Validation, Source Verification & Human Publication Approval

SafeStride enforces a strict three-stage separation before any record becomes visible to users:

### 5.1 Stage 1 — Technical Data Validation (Automated Runtime Gate)
Implemented in `src/server/lib/firestoreValidation.ts`:
- Requires `is_published === true`, `is_synthetic === false`, `verification_status === "verified"`.
- Rejects IDs in the `EXCLUDED_TEST_DOC_IDS` exclusion list (`demo_awareness_001`).
- Enforces timestamp integrity: `created_at`, `updated_at`, and `last_verified_at` must be non-null valid timestamps, must not exceed `now + 5 minutes` (`MAX_FUTURE_CLOCK_SKEW_MS = 300000`), and `updated_at >= created_at`.
- Enforces `https://` URLs with no embedded credentials, no numeric IPv4/IPv6 literal hosts, and no placeholder/local domains (`example.test`, `example.com`, `example.org`, `example.net`, `localhost`, `127.0.0.1`, `::1`, `*.test`, `*.local`).
- Validates helpline `phone_number` (`^[+0-9 ()-]{3,30}$`, 3–20 digits, rejecting `555-01xx` and all-zero strings) and `text_line` (3–60 chars, 3–20 digits, rejecting URLs and placeholders).

### 5.2 Stage 2 — Source Authenticity Verification (Human Review Gate)
**A syntactically valid HTTPS URL or telephone number never proves authenticity.** Before a document is eligible for publication, a human reviewer must verify it directly against the original authoritative institutional source:
- **All collections:** Confirm that `source_url` resolves to the official institutional domain, matches `source_name`, and accurately reflects `title`, `summary`, and `content`.
- **Helplines (`helplines` & `gbv_support_resources`):** Confirm directly on the official organization or government directory: (1) organization name, (2) active `phone_number`, (3) `country_or_region` / `region` geographical coverage, (4) `support_scope` / service purpose, and (5) `availability` hours. Optional `text_line`, `access_url`, and `chat_url` fields must likewise be verified directly against the official institutional directory so they cannot introduce unverified, spoofed, or outdated contact endpoints.
- **PCOS Resources (`pcos_resources`):** Require authoritative clinical/public-health sources (such as WHO, NIH/NICHD, NHS, ACOG) and verify that `medical_disclaimer` accurately states the content is educational and non-diagnostic.

### 5.3 Stage 3 — Human Publication Approval
Only after Stage 2 passes does an authorized editor/ETL approver set `verification_status: "verified"`, `is_published: true`, `is_synthetic: false`, and record the verification timestamp in `last_verified_at`.

### 5.4 Proposed Additional Verification Metadata (Subject to Human Approval)
Without altering the currently locked 14-field base contract, the following optional audit fields are proposed for future human approval before live ingestion:
- `verification_method` (`string`): e.g., `"official_directory_cross_check"` | `"clinical_guideline_review"`.
- `verified_by_role` (`string`): Role identifier of reviewer (never exposing personal reviewer PII).
- `next_review_due_at` (`timestamp`): Scheduled re-verification deadline (e.g., 180 days for helplines).

---

## 6. Composite Index Design & Proposed `firestore.indexes.json`

Every resource endpoint queries Firestore with:
`WHERE is_published == true AND is_synthetic == false AND verification_status == "verified"` + optional `language` and/or `category` + `ORDER BY last_verified_at DESC, __name__ DESC`.

Cloud Firestore implicitly appends `__name__ DESCENDING` to composite indexes whose final explicit order field is `last_verified_at DESCENDING`. Accordingly, `firestore.indexes.json` omits explicit `__name__` entries per Firebase CLI conventions while `queryVerifiedFirestoreResources` explicitly specifies `.orderBy('last_verified_at', 'desc').orderBy(FieldPath.documentId(), 'desc')` for deterministic tie-breaking.

**Proposed Configuration File:** `/firestore.indexes.json` (**20 composite indexes total**, `queryScope: "COLLECTION"`, **not deployed — subject to human approval**):

| Collection | Default Listing Index *(no filter)* | `category` Filter Index | `language` Filter Index | `language` + `category` Index |
| --- | --- | --- | --- | --- |
| `awareness_articles` | **Required** (active UI) | **Required** (active UI) | Precautionary (API-supported) | Precautionary (API-supported) |
| `self_defence_resources` | **Required** (active UI) | **Required** (active UI) | Precautionary (API-supported) | Precautionary (API-supported) |
| `pcos_resources` | **Required** (active UI) | Precautionary (API-supported) | Precautionary (API-supported) | Precautionary (API-supported) |
| `gbv_support_resources` | **Required** (active UI) | **Required** (active UI) | Precautionary (API-supported) | Precautionary (API-supported) |
| `helplines` | **Required** (active UI) | **Required** (active UI) | Precautionary (API-supported) | Precautionary (API-supported) |

- **9 Required Indexes:** 5 default listing indexes + 4 `category`-filtered indexes exercised by the current frontend pages and default API calls.
- **11 Precautionary Indexes:** 1 `pcos_resources` category index + 5 `language`-only indexes + 5 `language + category` combined indexes, included because all 5 backend routes already validate and support `?language=` and `?category=` parameters.

---

## 7. Security Architecture & Least-Privilege IAM Configuration

### 7.1 Rules vs. IAM Separation
- **Client Access (Firestore Rules):** Production security rules deny all direct client reads and writes (`allow read, write: if false`). No client Firebase SDK or `VITE_FIREBASE_*` configuration exists.
- **Server Access (Google Cloud IAM):** The Firebase Admin SDK **bypasses Firestore client security rules** and is governed entirely by **Google Cloud IAM** permissions on the executing service account or workload identity.

### 7.2 Separate Least-Privilege Service Accounts

1. **Application Backend Identity** (e.g., `safestride-api-reader@<project-id>.iam.gserviceaccount.com`):
   - **Recommended Role:** **`roles/datastore.viewer`** (Cloud Datastore Viewer).
   - **Permissions & Limitations:** Grants read-only access to Firestore entities and index metadata (`datastore.entities.get`, `datastore.entities.list`, `datastore.databases.get`, `datastore.indexes.get`, `datastore.indexes.list`). **Cannot create, modify, or delete documents, deploy indexes, or modify IAM/billing.** Note: `roles/datastore.viewer` applies across the project's Firestore database (IAM does not restrict per-collection within `(default)`), so collection access is enforced by the Express route allowlist.
   - **Prohibited Roles:** Never assign `roles/owner`, `roles/editor`, `roles/datastore.owner`, or `roles/firebase.admin` to the application runtime service account.

2. **Future ETL Pipeline Identity** (e.g., `safestride-etl-writer@<project-id>.iam.gserviceaccount.com`):
   - **Recommended Role:** **`roles/datastore.user`** (Cloud Datastore User), or a narrower custom IAM role granting only `datastore.entities.get`, `datastore.entities.list`, `datastore.entities.create`, and `datastore.entities.update` (omitting `datastore.entities.delete` and index administration if ETL deletions are prohibited).
   - **Permissions & Limitations:** Allows reading/writing Firestore documents and batch operations, while **prohibiting project-level IAM edits, billing changes, and database/index administration**.

### 7.3 Manual Credential Configuration Instructions (No Key Generation)
1. **Preferred (GCP / Cloud Run / GCE):** Attach the `safestride-api-reader` service account directly as the runtime identity and set `FIREBASE_USE_ADC=true` (no private key file required).
2. **External Node Host / Secret Manager Fallback:** Store the service account JSON exclusively in the host's server-side secret manager (`FIREBASE_SERVICE_ACCOUNT_JSON` or `FIREBASE_PROJECT_ID` + `FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY` or `GOOGLE_APPLICATION_CREDENTIALS`).
3. Never commit JSON key files (`.gitignore` excludes `*firebase-adminsdk*.json`, `*service-account*.json`, `serviceAccountKey.json`, `credentials/`), never prefix Firebase Admin variables with `VITE_`, and rotate keys immediately if exposure is suspected.

### 7.4 API Route Authentication
All five `/api/resources/*` routes enforce `requireSupabaseAuth` (`Authorization: Bearer <supabase_jwt>`) and expose strictly read-only `GET` handlers.

---

## 8. Backend API Endpoints, Pagination & Health Behavior

Mounted at `/api/resources`:
- `GET /api/resources/awareness` -> `awareness_articles`
- `GET /api/resources/self-defence` -> `self_defence_resources`
- `GET /api/resources/pcos` -> `pcos_resources`
- `GET /api/resources/gbv-support` -> `gbv_support_resources`
- `GET /api/resources/helplines` -> `helplines`

**Bounded Pagination & Cursor Safety (`queryVerifiedFirestoreResources`):**
- **Bounded Reads:** Queries fetch at most `limit + 1` documents (`limit` integer `1..20`, default `10`). Never performs unbounded collection scans.
- **Deterministic Ordering:** `orderBy('last_verified_at', 'desc').orderBy(FieldPath.documentId(), 'desc')` guarantees consistent page boundaries when multiple documents share identical `last_verified_at` timestamps.
- **Collection & Filter Cursor Validation:** When `cursor` is provided, the server checks `cursor` format (`^[A-Za-z0-9_-]{1,128}$`), rejects excluded IDs (`demo_awareness_001`), fetches `db.collection(collection).doc(cursor).get()` from the target collection, and verifies the cursor document satisfies `is_published === true`, `is_synthetic === false`, `verification_status === 'verified'`, non-null `last_verified_at`, and any active `language` / `category` filters (returning HTTP `400 INVALID_CURSOR` otherwise).
- **Non-Skipping Invalid-Document Handling:** `hasMore` (`snapshot.docs.length > limit`) and `nextCursor` (ID of the last document in `pageDocs`) are computed from the underlying query page rather than the post-validation array. Even if all documents in a fetched page fail runtime validation (`items: []`), `hasMore: true` and `nextCursor` advance pagination cleanly to the next page without skipping valid subsequent records. The frontend hook (`useVerifiedResources.ts`) exposes `'page_excluded_has_more'` so users can advance to subsequent pages.

**Health Endpoint (`GET /api/health`):**
Reports `firebaseConfigurationAvailable`, `firebaseAdminInitialized`, and `firestoreLiveConnectivity` (`'not_configured' | 'not_yet_tested' | 'verified' | 'unavailable'`) accurately without assuming live connectivity from environment variable presence.

---

## 9. API Input/Output Schemas

### 9.1 Request Query Parameters
```json
{
  "limit": "integer string 1..20 (default 10)",
  "cursor": "optional string matching ^[A-Za-z0-9_-]{1,128}$",
  "language": "optional string matching ^[a-z]{2}(?:-[a-z0-9]{2,8})?$",
  "category": "optional collection-specific category slug"
}
```

### 9.2 Success Response (`200 OK`) & Error Responses
- `200 OK`: `{ collection, items, pagination: { limit, nextCursor, hasMore }, filters: { language, category }, excludedInvalidCount, retrievedAt }`
- `400 Bad Request`: `{ "error": "...", "code": "INVALID_QUERY_PARAMETERS" | "INVALID_CURSOR" }`
- `401 Unauthorized`: `{ "error": "...", "code": "MISSING_BEARER_TOKEN" | "INVALID_OR_EXPIRED_SESSION" }`
- `503 Service Unavailable`: `{ "error": "...", "code": "FIRESTORE_NOT_CONFIGURED" | "FIRESTORE_UNAVAILABLE", "collection": "..." }`

---

## 10. Python & Pandas ETL Pipeline Plan (Execution Deferred Beyond Prompts 13–14, Within Day 5 Roadmap)

ETL execution is **not performed in Prompts 13–14**, while remaining part of the **Day 5 roadmap**. When executed, the Python/Pandas pipeline will log every run to the existing PostgreSQL `public.etl_logs` table (`database/schema.sql`) without modifying the PostgreSQL schema:

### 10.1 Exact Mapping to PostgreSQL `public.etl_logs`

| `public.etl_logs` Column | Type & Constraint (`database/schema.sql`) | Populated By Planned Firestore ETL |
| --- | --- | --- |
| `id` | `UUID PRIMARY KEY DEFAULT gen_random_uuid()` | Generated by PostgreSQL on initial `INSERT` |
| `pipeline_name` | `VARCHAR(100) NOT NULL` (`len >= 2`) | e.g., `'firestore_educational_catalog_etl'` |
| `source_file` | `VARCHAR(255) NOT NULL` | Input CSV/JSON filename or manifest path |
| `source_format` | `VARCHAR(10) NOT NULL` (`'csv' \| 'json'`) | `'csv'` or `'json'` |
| `target_store` | `VARCHAR(20) NOT NULL` (`'postgresql' \| 'firestore'`) | `'firestore'` |
| `records_read` | `INTEGER NOT NULL DEFAULT 0` (`>= 0`) | Total source rows/objects read from input file |
| `records_valid` | `INTEGER NOT NULL DEFAULT 0` (`>= 0`) | Rows passing technical validation + URL/phone/enum checks |
| `records_loaded` | `INTEGER NOT NULL DEFAULT 0` (`>= 0`) | Valid documents successfully written/staged to Firestore |
| `records_rejected` | `INTEGER NOT NULL DEFAULT 0` (`>= 0`) | Rows failing schema, URL, phone, or required-field checks |
| `processing_duration_ms` | `INTEGER NULL` (`>= 0` on finish, `NULL` while `'running'`) | Elapsed milliseconds between start and completion |
| `status` | `VARCHAR(20) NOT NULL` (`'running' \| 'success' \| 'partial' \| 'failed'`) | `'running'` at start; `'success'`, `'partial'`, or `'failed'` at finish |
| `error_summary` | `TEXT NULL` | Sanitized summary of rejection/write failure reasons (no secrets/PII) |
| `started_at` | `TIMESTAMPTZ NOT NULL DEFAULT now()` | Run start timestamp |
| `completed_at` | `TIMESTAMPTZ NULL` (`NULL` while `'running'`, `>= started_at` on finish) | Run completion timestamp |

### 10.2 Lifecycle & Constraint Satisfaction
1. **Run Start (`status = 'running'`):** Insert row with `status = 'running'`, `target_store = 'firestore'`, counts `0`, `completed_at = NULL`, and `processing_duration_ms = NULL` (satisfies `chk_etl_logs_lifecycle`).
2. **Processing & Staging:** Read all candidate rows (`records_read`), normalize whitespace/enums, generate deterministic SHA-256-suffixed document IDs, and partition into `records_valid` vs `records_rejected`. Stage unverified rows with `verification_status = 'unverified'`, `is_published = false`, `last_verified_at = NULL` until Stage 2/3 human approval, or load only human-approved rows. Never modify `demo_awareness_001`.
3. **Run Completion (`UPDATE`):** Set `completed_at = now()`, `processing_duration_ms >= 0`, and final counts satisfying:
   - `chk_etl_logs_count_bounds`: `records_valid + records_rejected <= records_read` and `records_loaded <= records_valid`.
   - `chk_etl_logs_completion_counts`:
     - `'success'`: `records_valid + records_rejected = records_read` **and** `records_loaded = records_valid`.
     - `'partial'`: `records_valid + records_rejected = records_read` (used when some valid documents fail Firestore batch write so `records_loaded < records_valid`).
     - `'failed'`: Fatal read/auth failure before all rows are processed.

---

## 11. Operational Constraints and Limitations

- **Spark Free Plan Quotas:** Daily Cloud Firestore limits (50K reads / 20K writes / 20K deletes per day); bounded page sizes (`<= 20`) and zero client-side polling protect quota.
- **Region & Backups:** Hosted in `europe-west3` (Frankfurt) with scheduled backups disabled; recovery relies on reproducible source manifests and deterministic ETL upserts.
- **Index Prerequisite:** Proposed indexes in `firestore.indexes.json` are not yet deployed and require human approval + `firebase deploy --only firestore:indexes` (or manual console creation) before live filtered/sorted queries succeed (`FAILED_PRECONDITION` maps safely to HTTP `503`).
- **Live Verification Prerequisite:** Live Firestore queries require provisioning server-side `roles/datastore.viewer` credentials or ADC in the deployment environment.
---

# 12. Day 5 – Actual Firestore Implementation

**Implementation dates:** December 6–7, 2026

This section updates the original Firestore design with the actual configuration, deployment, testing and publication results.

The implementation status documented below supersedes the earlier planned implementation status.

## 12.1 Firebase Project Configuration

| Configuration | Actual implementation |
|---|---|
| Project name | SafeStride |
| Project ID | safestride-5b57f |
| Firebase plan | Spark |
| Database technology | Cloud Firestore |
| Database edition | Standard |
| Database identifier | Default |
| Database region | europe-west3 |
| Physical location | Frankfurt, Germany |
| Initial security mode | Production |
| Scheduled backups | Disabled |
| Authentication provider | Supabase Authentication |
| Backend integration | Firebase Admin SDK |
| Live connectivity | Verified |

Firebase Authentication was not introduced because Supabase Authentication already manages SafeStride user accounts and authentication sessions.

## 12.2 Implemented Database Architecture

SafeStride uses a polyglot persistence architecture that combines relational and document-oriented database technologies.

| Technology | Responsibility |
|---|---|
| PostgreSQL | Private user information, operational records, statistical observations and monitoring information |
| Firebase Firestore | Public educational resources and support information |
| Supabase Authentication | User authentication and session management |
| Node.js and Express | Authenticated application API |
| Firebase Admin SDK | Server-side Firestore connectivity |
| Python ETL | External resource preparation and validation |

No private user profiles, emergency contacts, personal SOS records or individual clinical records were stored in Firestore.

## 12.3 Implemented Architecture Diagram

```mermaid
flowchart TD
    A[SafeStride React Frontend] --> B[Node.js and Express Backend]
    B --> C[Supabase Authentication]
    B --> D[(PostgreSQL)]
    B --> E[Firebase Admin SDK]
    E --> F[(Firebase Firestore)]

    F --> G[Awareness Articles]
    F --> H[Self-Defence Resources]
    F --> I[PCOS Resources]
    F --> J[GBV Support Resources]
    F --> K[Helplines]

    L[Python ETL Pipeline] --> M[Candidate Resource Validation]
    M --> N[Human Review]
    N --> O[Controlled Loading Plan]
    O -. Future Automated Loading .-> F

    P[Authorized Human Administrator] --> F
```

The automated Firestore loading mechanism was implemented but was not executed against the live database during Day 5.

The live helpline document was published manually through the Firebase console.

# 13. Implemented Security Configuration

## 13.1 Firestore Security Rules

The following Firestore security rules were applied:

```javascript
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

These rules prevent direct client-side reading and writing of Firestore documents.

The SafeStride frontend communicates with the authenticated Node.js backend rather than accessing Firestore directly.

Firebase Admin SDK operations are authorized through Google Cloud IAM permissions.

## 13.2 Service Account Configuration

A dedicated service account was created for application resource retrieval.

| Configuration | Value |
|---|---|
| Service account name | SafeStride API Reader |
| IAM role | Cloud Datastore Viewer |
| IAM role identifier | roles/datastore.viewer |
| Document retrieval | Permitted |
| Document creation | Not permitted |
| Document modification | Not permitted |
| Document deletion | Not permitted |

The read-only service account follows the principle of least privilege.

A separate controlled ETL writer account would be required for automated resource publication.

No dedicated ETL writer credentials were configured or used during Day 5.

## 13.3 Credential Management

The Firebase service account credentials were configured through Google AI Studio Secrets using:

```text
FIREBASE_SERVICE_ACCOUNT_JSON
```

The credentials must not be:

- Embedded in frontend application code.
- Published to GitHub.
- Included in documentation.
- Included in ETL reports.
- Exposed through application API responses.

Long-lived service account keys require secure storage and should be rotated or revoked when no longer required.

# 14. Composite Index Deployment

## 14.1 Index Configuration

The approved firestore.indexes.json configuration contains 20 composite indexes.

| Collection | Number of indexes |
|---|---:|
| awareness_articles | 4 |
| self_defence_resources | 4 |
| pcos_resources | 4 |
| gbv_support_resources | 4 |
| helplines | 4 |
| **Total** | **20** |

The four index configurations for each collection support:

1. Publication and verification filtering.
2. Publication and verification filtering with language.
3. Publication and verification filtering with category.
4. Publication and verification filtering with language and category.

The indexes support descending ordering by the last verification timestamp.

## 14.2 Firebase Deployment Configuration

The following firebase.json configuration was created in the repository root:

```json
{
  "firestore": {
    "indexes": "firestore.indexes.json"
  }
}
```

The Firebase CLI was installed and authenticated locally.

The index configuration was deployed using the Windows command:

```powershell
firebase.cmd deploy --only firestore:indexes --project safestride-5b57f
```

All 20 composite indexes were reported as successfully enabled.

The index deployment requirement identified in the original Firestore design has therefore been completed.

# 15. Live Firestore Connectivity

The application backend was connected to the configured Firebase project.

The backend health endpoint reported the following connectivity information:

| Health attribute | Reported value |
|---|---|
| firebaseConfigurationAvailable | true |
| firebaseAdminInitialized | true |
| firebaseCredentialSource | service_account_json |
| firestoreLiveConnectivity | verified |

The health endpoint distinguished configured credentials from actual verified database connectivity.

Live Firestore connectivity was subsequently demonstrated through successful retrieval of a manually published helpline document.

# 16. Demonstration Document

An initial fictional awareness document was created for testing publication controls.

| Attribute | Value |
|---|---|
| Collection | awareness_articles |
| Document ID | demo_awareness_001 |
| Title | Personal Safety Awareness (Demo) |
| Category | personal_safety |
| Source name | SafeStride Demo |
| Source URL | https://example.test |
| Language | en |
| verification_status | unverified |
| is_published | false |
| is_synthetic | true |
| last_verified_at | null |

The document was intentionally retained as an unpublished fictional resource.

The application successfully excluded the document from the live educational resource catalogue.

The demonstration document must not be published, overwritten or treated as verified educational information.

# 17. External Resource ETL Implementation

The planned Firestore ETL mechanism was implemented through the Python ETL pipeline.

The following components support resource preparation and controlled loading:

| Component | Purpose |
|---|---|
| etl/adapters/firestore_resources.py | Resource transformation and validation |
| etl/validate.py | Structural and publication validation |
| etl/load_plan.py | Controlled loading-plan preparation |
| etl/controlled_firestore_loader.py | Controlled Firestore loading mechanism |
| etl/resources/ | Candidate resource JSON files |
| etl/tests/test_etl_pipeline.py | Automated ETL testing |

## 17.1 Candidate Resource Files

| Resource file | Target collection | Proposed source |
|---|---|---|
| awareness_articles.json | awareness_articles | World Health Organization |
| self_defence_resources.json | self_defence_resources | World Health Organization |
| pcos_resources.json | pcos_resources | National Health Service |
| gbv_support_resources.json | gbv_support_resources | United Kingdom Government |
| helplines.json | helplines | Hilfetelefon Gewalt gegen Frauen |

Each file contains a candidate educational resource prepared for technical validation and subsequent human review.

The candidate JSON files must not be treated as automatically verified or approved resources.

## 17.2 Candidate Validation Results

Google AI Studio reported the following candidate validation results:

| Metric | Result |
|---|---:|
| Candidate documents read | 5 |
| Structurally valid documents | 5 |
| Automatically approved documents | 0 |
| Documents blocked pending approval | 5 |
| Documents automatically loaded | 0 |

All five candidates passed the reported structural validation stage.

However, none was automatically approved for live publication.

This demonstrates the distinction between structural document validation and human publication approval.

## 17.3 Controlled Loading Requirements

The controlled Firestore loading mechanism requires:

- Valid collection-specific document structures.
- Approved source information.
- Explicit human verification.
- Valid publication status.
- Non-synthetic classification.
- Deterministic document identifiers.
- Separate authorized writer credentials.
- Explicit authorization for live execution.

The application API reader must not be used for controlled resource publication.

The automated loading mechanism was not executed against the live database during Day 5.

# 18. Manually Published Helpline Document

To demonstrate successful live Firestore storage and retrieval, one public helpline document was manually created through the Firebase console.

## 18.1 Document Identification

| Attribute | Value |
|---|---|
| Collection | helplines |
| Document ID | hilfetelefon_gewalt_gege_national_hotline_en_18e837d3f4fbbf17 |
| Resource title | Hilfetelefon – Violence against Women |
| Country | Germany |
| Official source | https://www.hilfetelefon.de/en.html |
| Telephone number | 116 016 |

## 18.2 Actual Document Fields

| Field | Firestore data type | Stored value |
|---|---|---|
| title | string | Hilfetelefon – Violence against Women |
| summary | string | Free and confidential nationwide counselling for women affected by violence in Germany. |
| content | string | Call 116 016 from within Germany for confidential, anonymous support. Telephone counselling is multilingual. Online counselling is available in German. This service is not an emergency dispatch service. |
| category | string | national_hotline |
| source_name | string | Hilfetelefon Gewalt gegen Frauen |
| source_url | string | https://www.hilfetelefon.de/en.html |
| language | string | en |
| country_or_region | string | Germany |
| phone_number | string | 116 016 |
| availability | string | 24/7, 365 days a year |
| is_toll_free | boolean | true |
| verification_status | string | verified |
| is_published | boolean | true |
| is_synthetic | boolean | false |
| tags | array | helpline, germany, safety |
| created_at | timestamp | Actual creation timestamp |
| updated_at | timestamp | Actual update timestamp |
| last_verified_at | timestamp | Timestamp entered during manual approval |

The document contains 18 fields.

The exact timestamp values are retained in Firestore rather than being reconstructed in this documentation.

The verification status reflects the manually assigned publication status. Technical validation alone does not independently establish factual accuracy.

## 18.3 Publication Method

The document was manually entered through the Firebase console.

The automated Firestore ETL loader was not used.

No automated loading success was recorded in PostgreSQL etl_logs for this manual operation.

The remaining four candidate educational resources were not published.

## 18.4 Document Identifier Consideration

The manually published document uses an identifier originally generated for the candidate resource.

The final manually entered title and source name differ from the original candidate resource identity.

Before future automated loading, the document identifier must be reconciled with the final resource identity to prevent duplicate documents.

# 19. Actual Application Retrieval

The manually published helpline was successfully displayed on the SafeStride GBV Support page.

The retrieval process operates as follows:

```mermaid
sequenceDiagram
    participant U as Authenticated User
    participant R as React Frontend
    participant A as Node.js Backend
    participant S as Supabase Authentication
    participant F as Firebase Firestore

    U->>R: Open GBV Support page
    R->>A: GET /api/resources/helplines
    A->>S: Validate authentication
    S-->>A: Authentication result
    A->>F: Query eligible helpline documents
    F-->>A: Return published document
    A->>A: Validate document structure
    A-->>R: Return eligible resource
    R-->>U: Display Hilfetelefon and 116 016
```

This confirmed successful integration between the existing Supabase authentication system, the Node.js backend, Firebase Firestore and the SafeStride frontend.

# 20. Firestore Collection Implementation Status

| Collection | Live document status | Application status |
|---|---|---|
| awareness_articles | One unpublished fictional document | Retrieval tested |
| self_defence_resources | Candidate prepared, not published | Page tested |
| pcos_resources | Candidate prepared, not published | Page tested |
| gbv_support_resources | Candidate prepared, not published | Page tested |
| helplines | One manually published public document | Live retrieval confirmed |

The five collection schemas and associated indexes are implemented.

However, Firestore creates collections through document storage. Collection schemas and indexes do not establish that every collection contains live documents.

The remaining educational resources require human review before publication.

# 21. Firestore Testing and Evaluation

| Test or verification | Result |
|---|---|
| Firebase project configuration | Completed |
| Firestore database configuration | Completed |
| Read-only IAM configuration | Completed |
| Firebase Admin SDK initialization | Passed |
| Live Firestore connectivity | Verified |
| Composite index deployment | 20/20 enabled |
| Awareness page loading | Passed |
| Self-defence page loading | Passed |
| PCOS page loading | Passed |
| GBV Support page loading | Passed |
| Fictional document exclusion | Passed |
| Live helpline retrieval | Passed |
| Candidate structural validation | 5/5 passed, AI-reported |
| Unapproved candidate blocking | 5/5 blocked, AI-reported |
| Latest Firestore automated tests | 10/10 passed, AI-reported |
| Latest Python ETL automated tests | 12/12 passed, AI-reported |
| TypeScript compilation | Passed, AI-reported |
| Application build | Passed, AI-reported |
| Automated live Firestore loading | Not executed |

The automated testing results reported by Google AI Studio are distinguished from practical application and database verification.

The final automated test suites were not all independently reproduced.

# 22. Updated ETL Monitoring Status

The original Firestore design described a planned integration with the existing PostgreSQL etl_logs table.

During Day 5, the controlled Firestore loader introduced loading-plan and audit information compatible with the intended monitoring architecture.

However:

- Candidate preparation is not equivalent to successful database loading.
- Structural validation is not equivalent to publication approval.
- A generated loading plan is not equivalent to an executed import.
- A staged document must not be counted as a successfully loaded document.
- The manually published helpline must not be reported as an automated ETL import.

The records_loaded metric must represent actual successful database writes.

Automated PostgreSQL audit-log persistence for live Firestore loading remains outstanding.

# 23. Updated Operational Limitations

The following limitations remain after Day 5:

- Only one public helpline document has been manually published.
- Four candidate educational resources remain unpublished.
- Automated Firestore loading has not been executed against the live database.
- Dedicated ETL writer credentials have not been configured.
- The controlled loader requires additional project-target verification.
- Sequential document writes require further protection against partial-loading failures.
- The manually published document identifier requires reconciliation.
- Technical validation cannot independently establish factual accuracy.
- Country-specific support information requires appropriate geographical context.
- Scheduled Firestore backups remain disabled.
- The Firebase Spark plan remains subject to free-tier quotas.
- Long-lived service account credentials require ongoing security management.
- Comprehensive application security testing remains scheduled for Day 7.

The previously identified index deployment and live connectivity prerequisites have been completed.

# 24. Final Day 5 Firestore Implementation Status

| Implementation activity | Status |
|---|---|
| Firestore database design | Completed |
| Five collection schemas | Completed |
| Firebase project configuration | Completed |
| Firestore security rules | Completed |
| Read-only service account | Completed |
| Backend Firebase integration | Completed |
| Authenticated resource endpoints | Completed |
| Composite index deployment | Completed |
| Live connectivity verification | Completed |
| Fictional document exclusion | Completed |
| Python resource ETL preparation | Completed |
| Candidate resource validation | Completed within reported test scope |
| Manual helpline publication | Completed |
| Live application resource retrieval | Completed |
| Automated Firestore loading | Deferred |
| Remaining resource publication | Deferred |
| Comprehensive security testing | Pending Day 7 |

# 25. Conclusion

Day 5 successfully established Firebase Firestore as the complementary NoSQL database for SafeStride.

The implementation introduced five document collection schemas, 20 deployed composite indexes, restricted backend access, authenticated resource retrieval and an external resource preparation pipeline.

Live Firestore functionality was demonstrated through successful retrieval of the manually published Hilfetelefon – Violence against Women document.

The existing PostgreSQL architecture and Supabase Authentication system were preserved.

The implementation demonstrates practical polyglot persistence by using relational storage for structured operational and statistical information and document-oriented storage for public educational resources.

The Firestore implementation is approved for continued development within the SafeStride demonstration environment.

Unrestricted automated publication and production deployment remain outside the approved Day 5 scope.

---

# Prompt 38 – Final Polyglot Boundary Reconciliation

In the final 17-table / 218-column PostgreSQL baseline (post-Migrations `005` and `006`), Cloud Firestore continues unchanged as the **read-only NoSQL catalog** across 5 collections and 20 composite indexes (`5` published public resources + `1` excluded `demo_awareness_001` synthetic record), strictly excluding user PII, PCOS logs, GPS tracking sessions, and SOS events. See `FINAL_TECHNICAL_REPORT.md` (§7) and `ACADEMIC_DEFENCE_GUIDE.md` (§Q2, §Q14).
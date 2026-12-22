# SafeStride – Database Design

**Development Stage:** Day 8 – Final Database Integration and Security Verification  
**Database Technologies:** PostgreSQL through Supabase and Firebase Firestore  
**Last Updated:** December 9, 2026  
**Status:** Implemented and tested within the academic prototype scope. Residual security and production-readiness limitations remain.

## 1. Introduction

The SafeStride database is designed to support women's safety, health awareness, emergency assistance, educational resources, statistical analytics and AI-assisted information.

The database structure was developed using Google AI Studio and refined through human review to improve data integrity, security, privacy and database performance.

The original relational database design was completed during Day 2, implemented during Day 3 and strengthened through additional database migrations during Days 4, 6 and 7.

The current relational database consists of 12 application tables, 148 attributes and 12 relationships.

Supabase Authentication manages user authentication separately from these application tables.

## 2. Database Architecture

SafeStride adopts a polyglot persistence architecture, which involves using different database technologies according to the type of information being stored.

| Technology | Purpose | Current Status |
|---|---|---|
| PostgreSQL | Stores structured relational data, user profiles, emergency contacts, SOS records, PCOS logs, GBV statistics and AI monitoring records. | Operational |
| Firebase Firestore | Stores approved public educational resources, awareness materials and GBV helplines. | Operational |
| Supabase Authentication | Manages user registration, login, credentials and authentication sessions. | Operational |

PostgreSQL was selected as the primary database because it supports relationships, transactions, data integrity constraints, SQL queries and Row-Level Security.

Firebase Firestore was selected to support flexible document-oriented educational resources that do not require complex relational relationships.

The architecture separates private operational information from public educational information.

### 2.1 Database Architecture Diagram

```mermaid
flowchart TD
    A[SafeStride Frontend] --> B[Node.js and Express Backend]

    B --> C[Supabase Authentication]
    B --> D[(PostgreSQL)]
    B --> E[Firebase Admin SDK]
    E --> F[(Firebase Firestore)]

    D --> G[User Safety and Health Records]
    D --> H[GBV Statistics and ETL Records]
    D --> I[AI Usage and Evaluation Records]

    F --> J[Awareness Articles]
    F --> K[Self-Defence Resources]
    F --> L[PCOS Educational Resources]
    F --> M[GBV Support Resources]
    F --> N[Helplines]

    O[External Data Sources] --> P[Python ETL Pipeline]
    P --> Q[Validation and Human Approval]
    Q --> R[Controlled Database Loading]
    R --> D
    R --> F

    B --> S[Gemini API]
    B --> T[Restricted Monitoring RPC]
    T --> D
```

### 2.2 Database Structure Summary

| Database Component | Day 2 | Day 4 | Day 6 | Day 8 |
|---|---:|---:|---:|---:|
| PostgreSQL application tables | 12 | 12 | 12 | 12 |
| PostgreSQL attributes | 129 | 129 | 148 | 148 |
| Database relationships | 12 | 12 | 12 | 12 |
| Tables with Row-Level Security | 12 | 12 | 12 | 12 |
| Original Row-Level Security policy baseline | 26 | 26 | 26 | 26 |

The Day 6 migration introduced 19 additional attributes without introducing additional application tables or foreign-key relationships.

The original 26 policies are a historical baseline, not the final policy count. Migration 004 adds restrictive SOS policies and changes grants and function permissions. The final total policy count was not independently recounted.

## 3. Database Entities

The current relational database contains the following 12 application tables.

| Table | Attributes | Purpose |
|---|---:|---|
| user_profiles | 7 | Stores basic user information and application preferences. |
| emergency_contacts | 10 | Stores trusted emergency contacts and their notification priorities. |
| sos_events | 8 | Records demonstration emergency events and their status. |
| sos_notifications | 8 | Records simulated notifications associated with SOS events and emergency contacts. |
| pcos_logs | 12 | Stores structured synthetic PCOS symptom measurements for prototype testing. |
| verified_sources | 10 | Maintains information about reference sources and their verification status. |
| gbv_indicators | 7 | Defines statistical indicators and their measurement units. |
| etl_logs | 14 | Records data extraction, transformation and loading activities. |
| gbv_statistics | 12 | Stores structured statistical observations related to gender-based violence. |
| ai_model_pricing | 12 | Maintains historical AI model pricing information. |
| ai_usage | 29 | Records AI token consumption, response times, request classifications, estimated costs and safety information. |
| ai_evaluations | 19 | Stores structured assessments of AI assistant responses. |
| **Total** | **148** | |

The database entities are organized into three main functional areas.

### 3.1 User Safety and Health

- user_profiles
- emergency_contacts
- sos_events
- sos_notifications
- pcos_logs

### 3.2 GBV Statistics and ETL Monitoring

- verified_sources
- gbv_indicators
- etl_logs
- gbv_statistics

### 3.3 AI Usage, Pricing and Evaluation

- ai_model_pricing
- ai_usage
- ai_evaluations

This separation supports maintainability, database normalization and appropriate access restrictions.

## 4. Primary and Foreign Keys

Every application table uses a UUID as its primary key.

Primary keys uniquely identify individual records and prevent duplicate record identifiers.

Foreign keys establish relationships between tables and ensure that related records reference valid parent records.

The user_profiles primary key also acts as a foreign key referencing the Supabase-managed auth.users table.

This connects the application profile to the corresponding authentication account without storing passwords in the application database.

Composite foreign keys are used in sos_notifications to ensure that emergency contacts and SOS events belong to the same user.

A composite foreign key is also used in ai_usage to maintain consistency between the AI model identifier and its associated pricing record.

The Day 6 migration introduced request-level uniqueness controls for AI monitoring but did not change the existing primary-key or foreign-key architecture.

## 5. Database Relationships

| Parent Entity | Related Entity | Relationship |
|---|---|---|
| auth.users | user_profiles | One-to-zero-or-one |
| user_profiles | emergency_contacts | One-to-many |
| user_profiles | sos_events | One-to-many |
| user_profiles | pcos_logs | One-to-many |
| user_profiles | ai_usage | One-to-many, optional user reference |
| sos_events | sos_notifications | One-to-many |
| emergency_contacts | sos_notifications | One-to-many |
| verified_sources | gbv_statistics | One-to-many |
| gbv_indicators | gbv_statistics | One-to-many |
| etl_logs | gbv_statistics | One-to-many |
| ai_model_pricing | ai_usage | One-to-many, optional pricing reference |
| ai_usage | ai_evaluations | One-to-many |

The many-to-many relationship between SOS events and emergency contacts is resolved through the sos_notifications associative table.

The 12 documented relationships include the relationship between the external Supabase authentication entity and the user_profiles application table.

## 6. Entity Relationship Diagram

The Entity Relationship Diagram illustrates the database entities and their relationship cardinalities.

```mermaid
erDiagram
    AUTH_USERS ||--o| USER_PROFILES : has
    USER_PROFILES ||--o{ EMERGENCY_CONTACTS : manages
    USER_PROFILES ||--o{ SOS_EVENTS : initiates
    USER_PROFILES ||--o{ PCOS_LOGS : records
    USER_PROFILES o|--o{ AI_USAGE : generates

    SOS_EVENTS ||--o{ SOS_NOTIFICATIONS : produces
    EMERGENCY_CONTACTS ||--o{ SOS_NOTIFICATIONS : receives

    VERIFIED_SOURCES ||--o{ GBV_STATISTICS : provides
    GBV_INDICATORS ||--o{ GBV_STATISTICS : defines
    ETL_LOGS ||--o{ GBV_STATISTICS : processes

    AI_MODEL_PRICING o|--o{ AI_USAGE : prices
    AI_USAGE ||--o{ AI_EVALUATIONS : receives
```

The external Supabase authentication entity is represented separately from the 12 application tables.

The relationship-level ERD remains applicable following the Day 6 migration because no additional foreign-key relationships were introduced.

However, the attribute-level ERD must include the 19 additional attributes introduced during Day 6.

The editable ERD is maintained in Draw.io format.

The original Draw.io ERD requires an attribute-level update to reflect the current database structure.

Complete attribute definitions are maintained in DATA_DICTIONARY.md.

## 7. Data Integrity

Several database mechanisms are used to maintain accurate and consistent information.

| Mechanism | SafeStride Application |
|---|---|
| PRIMARY KEY | Uniquely identifies each record. |
| FOREIGN KEY | Prevents records from referencing nonexistent parent records. |
| Composite foreign keys | Maintain ownership consistency and pricing relationships. |
| NOT NULL | Ensures mandatory information is provided. |
| UNIQUE | Prevents duplicate contact priorities, daily PCOS logs and statistical observations. |
| Unique partial indexes | Prevent multiple active SOS events and duplicate identified AI monitoring requests. |
| CHECK | Restricts invalid health measurements, statistical values, evaluation scores and other database inputs. |
| DEFAULT | Automatically provides appropriate initial values. |
| Database triggers | Maintain timestamps, protect ownership and validate database operations. |
| Transactions | Prevent incomplete database installation, SOS creation and monitoring persistence. |
| Exclusion constraints | Prevent overlapping AI model pricing periods. |
| JSONB validation | Restricts the structure of stored AI evaluation dimensions. |
| Advisory transaction locks | Support controlled concurrent operations and request deduplication. |

Missing measurements are stored as NULL rather than being automatically converted to zero.

This distinction improves the accuracy of health, statistical and AI usage analysis.

For example, unavailable Gemini pricing is not represented as a genuine zero-cost AI request.

Similarly, missing GBV statistical observations are not interpreted as evidence that no violence occurred.

## 8. Database Normalization

The database was designed using the principles of First Normal Form, Second Normal Form and Third Normal Form.

Separate tables were introduced for GBV indicators and AI model pricing to reduce repeated information and improve consistency.

The original Day 2 assessment identified ten application tables as broadly satisfying Third Normal Form.

Controlled denormalization was retained in sos_notifications and ai_usage to support ownership enforcement, pricing consistency and efficient monitoring.

### 8.1 Controlled Denormalization in SOS Notifications

The sos_notifications table retains ownership-related information to support composite foreign-key relationships.

This allows the database to enforce consistency between the owner of an SOS event and the owner of the associated emergency contact.

Although this introduces controlled redundancy, it strengthens ownership integrity.

### 8.2 Controlled Denormalization in AI Usage

The ai_usage table retains model-related information, token measurements and derived operational values.

This supports historical pricing consistency, monitoring and performance analysis.

The retained information must remain consistent with the relevant pricing record where one is available.

### 8.3 Structured Evaluation Storage

During Day 6, structured JSONB information was introduced in ai_evaluations.

The dimension_results attribute stores the evaluation dimensions, assessment methods, statuses and scores associated with an assistant response.

This approach preserves a structured evaluation snapshot without introducing a separate evaluation-dimension table.

The implementation also stores unassessed dimension identifiers and summary evaluation counts.

These design decisions introduce controlled structured redundancy and require appropriate database validation.

The original Day 2 normalization assessment should therefore not be treated as an unchanged assessment of the complete Day 6 schema.

The updated normalization implications are documented separately in DATABASE_NORMALIZATION.md.

## 9. Database Security and Privacy

Row-Level Security is enabled on all 12 application tables.

The security architecture is designed to ensure that authenticated users can access only their own private records.

Approved reference information and verified, non-synthetic GBV statistics are accessible according to the configured database permissions and application access requirements.

Operational tables containing AI usage, pricing, evaluations and ETL records are protected from unrestricted client access.

AI monitoring retrieval is now supported through a dedicated authenticated-user RPC rather than unrestricted direct table access.

### 9.1 Privacy Measures

The database design incorporates the following privacy measures:

- Passwords are managed separately through Supabase Authentication.
- Precise GPS coordinates are not stored.
- Sensitive AI conversation transcripts are not retained.
- Survivor safety plans are not stored by default.
- Fictional prototype data is separated from actual data.
- System-managed synthetic-data classifications are protected from ordinary user modification.
- SOS functionality remains restricted to demonstration mode.
- Individual clinical datasets remain outside the application databases.
- Raw datasets and database credentials are excluded from GitHub.
- AI monitoring records exclude raw user prompts and raw assistant responses.
- Personally identifiable information is redacted within the assistant processing workflow.
- Public educational information is separated from private operational records.

Removing a user identifier from AI usage records reduces direct identification risks but does not guarantee complete anonymity.

### 9.2 Authentication and Ownership

Supabase Authentication provides the authenticated user identity.

The application backend uses this identity when processing protected database operations.

Row-Level Security and ownership-related database constraints provide additional protection against unauthorized access.

Initial application-level user isolation and database-level read isolation were successfully tested using fictional user accounts.

Day 7 SQL role simulations tested selected cross-user modifications. Day 8 authenticated REST checks extended read-isolation evidence. Exhaustive live cross-user CRUD testing remains outstanding.

## 10. Emergency Contact and SOS Database Design

During Day 4, the existing relational database design was extended to support persistent emergency contact management and atomic Demonstration Mode SOS transactions.

The original application tables, attributes and foreign-key relationships were preserved.

### 10.1 Emergency Contact Management

The emergency_contacts table supports the four fundamental CRUD operations.

| Operation | SQL Operation | Application Functionality |
|---|---|---|
| Create | INSERT | Add an emergency contact |
| Read | SELECT | Retrieve existing emergency contacts |
| Update | UPDATE | Modify contact information or active status |
| Delete | DELETE | Remove an emergency contact |

Each authenticated user can manage a maximum of five emergency contacts through unique priority positions ranging from 1 to 5.

The existing foreign-key relationship between user_profiles and emergency_contacts ensures that every emergency contact belongs to an existing user profile.

### 10.2 Day 4 Database Migration

The following SQL migration was introduced:

`database/migrations/001_day4_atomic_sos_and_guards.sql`

The migration was manually reviewed, approved and successfully executed in Supabase on December 2, 2026.

| Database Component | Type | Purpose |
|---|---|---|
| fn_trigger_demo_sos | PostgreSQL function | Creates SOS events and simulated notifications within one transaction. |
| fn_enforce_sos_status_transition | Trigger function | Enforces valid SOS lifecycle transitions and timestamp protection. |
| uq_sos_events_one_active_per_user | Unique partial index | Prevents multiple active SOS events for the same user. |
| trg_sos_events_status_transition | Database trigger | Executes lifecycle integrity checks before SOS records are updated. |

The new unique partial index replaced the previous non-unique active SOS index.

### 10.3 Atomic SOS Transaction Design

The fn_trigger_demo_sos function implements atomic SOS creation using PostgreSQL.

The function performs the following operations:

1. Retrieves the authenticated user identity.
2. Validates the demonstration area label.
3. Acquires a transaction-level advisory lock.
4. Checks whether the user already has an active SOS event.
5. Creates a new demonstration SOS event.
6. Retrieves active emergency contacts belonging to the authenticated user.
7. Creates simulated notification records for those contacts.
8. Returns the SOS event identifier, timestamp and number of notifications created.

If any operation fails, the transaction is rolled back and incomplete SOS records are not retained.

The application backend uses this function through a Remote Procedure Call (RPC).

Originally, Migration 001 used SECURITY INVOKER. Migration 004 replaced this with a restricted SECURITY DEFINER function that validates auth.uid(), the area label and profile existence, and forces demonstration mode. Direct authenticated SOS writes are denied.

```mermaid
flowchart TD
    A[Authenticated SOS Request] --> B[Validate User and Area Label]
    B --> C[Acquire Transaction Lock]
    C --> D{Existing Active SOS?}

    D -->|Yes| E[Reject Duplicate Request]
    D -->|No| F[Create SOS Event]

    F --> G[Retrieve Active Emergency Contacts]
    G --> H[Create Simulated Notifications]

    H --> I{All Operations Successful?}
    I -->|Yes| J[Commit Transaction]
    I -->|No| K[Rollback Transaction]

    J --> L[Return SOS Confirmation]
    K --> M[Return Controlled Error]
```

### 10.4 SOS Lifecycle Design

The SOS lifecycle consists of three possible statuses.

| Status | Description |
|---|---|
| active | An SOS event has been initiated and remains open. |
| resolved | An active SOS event has been marked as resolved. |
| cancelled | An active SOS event has been cancelled. |

The following lifecycle transitions are permitted:

| Initial Status | New Status | Permitted |
|---|---|---|
| active | resolved | Yes |
| active | cancelled | Yes |
| resolved | active | No |
| cancelled | active | No |
| resolved | cancelled | No |
| cancelled | resolved | No |

Resolved and cancelled events are terminal states.

The lifecycle trigger prevents completed SOS events from being reactivated and protects their historical timestamps.

### 10.5 Cascading Deletion

The existing relationship between emergency_contacts and sos_notifications uses ON DELETE CASCADE.

During Day 4 testing, I deleted a temporary fictional emergency contact and verified that its associated simulated notification was automatically removed.

The related SOS event remained stored in PostgreSQL.

| Nadia's Records | Before Deletion | After Deletion |
|---|---:|---:|
| Emergency contacts | 3 | 2 |
| SOS events | 3 | 3 |
| SOS notifications | 7 | 6 |

This design maintains referential integrity by preventing notification records from referencing deleted emergency contacts.

However, it also means that deleting an emergency contact removes their associated historical notification records.

This is a documented design trade-off.

### 10.6 SOS Security Hardening (Day 7)

The existing Row-Level Security architecture was preserved during Day 4.

The implemented security controls include authenticated access, ownership restrictions, server-side validation, anonymous RPC execution restrictions and lifecycle integrity enforcement.

The Day 4 direct-write permission gap was addressed by Migration 004. Authenticated users retain owner-scoped SELECT access but cannot directly insert, update or delete SOS events or notifications. The controlled trigger and transition RPCs enforce ownership and lifecycle rules. SQL role simulations and live application workflows passed; direct SOS mutation attempts using genuine REST JWTs remain untested.

## 11. AI Monitoring and Cost Management

The database supports AI performance monitoring through the following existing tables:

- ai_usage
- ai_model_pricing
- ai_evaluations

During Day 6, these components were integrated with the Gemini-powered SafeStride assistant and AI monitoring dashboard.

### 11.1 AI Usage

The ai_usage table records information concerning:

- Prompt tokens.
- Cached prompt tokens.
- Completion tokens.
- Thinking tokens.
- Total token consumption.
- Response times.
- Request status.
- Token reconciliation status.
- Estimated API costs.
- Response classification.
- Safety intervention information.
- Pricing availability.

The table supports monitoring of both Gemini-generated and deterministic assistant responses.

### 11.2 AI Model Pricing

The ai_model_pricing table maintains historical model pricing information.

Historical pricing records allow estimated costs to be calculated using the pricing applicable when a request was made.

Cached prompt tokens are treated as part of the total prompt tokens to prevent double counting.

Cost calculations must also account for the applicable provider billing rules.

Where verified pricing is unavailable, the estimated financial expenditure remains NULL.

The application does not invent pricing information.

### 11.3 AI Evaluations

The ai_evaluations table stores structured assessments of assistant responses.

The evaluation framework supports 11 dimensions covering response quality, relevance, grounding, safety and other applicable requirements.

The evaluation design distinguishes between passed, failed and unassessed dimensions.

Human clinical accuracy remains unassessed until genuine qualified review has been completed.

Where a mandatory safety criterion fails, the overall evaluation score is capped at a maximum of 2 out of 5.

Detailed evaluation methodology and practical results are maintained in AI_EVALUATION.md.

## 12. Day 6 Database Migration

The original database design contained 129 attributes across 12 application tables.

During Day 6, additional monitoring and evaluation requirements were identified.

An initial migration was generated as:

`database/migrations/002_day6_ai_monitoring_and_rls.sql`

Following human review, this migration was superseded by a more restricted database persistence architecture.

Migration 002 was not executed against the live database.

The approved replacement migration was:

`database/migrations/003_day6_restricted_monitoring_persistence.sql`

Migration 003 was manually reviewed and successfully executed through the Supabase SQL Editor on December 8, 2026.

### 12.1 Schema Changes

| Table | Original Attributes | Additional Attributes | Current Attributes |
|---|---:|---:|---:|
| ai_usage | 17 | 12 | 29 |
| ai_evaluations | 12 | 7 | 19 |
| Remaining ten tables | 100 | 0 | 100 |
| **Total** | **129** | **19** | **148** |

The updated database structure was verified through SQL queries following migration execution.

No additional application tables or foreign-key relationships were introduced.

### 12.2 Additional AI Usage Attributes

| Attribute | Data Type | Purpose |
|---|---|---|
| request_id | VARCHAR(80) | Identifies an assistant request for monitoring and duplicate prevention. |
| selected_topic_category | VARCHAR(40) | Records the topic category selected by the user. |
| detected_domain | VARCHAR(40) | Records the actual domain detected in the user's question. |
| gemini_invoked | BOOLEAN | Indicates whether the Gemini API was invoked. |
| response_mechanism | VARCHAR(60) | Identifies the mechanism used to produce the response. |
| finish_reason | VARCHAR(40) | Records the available provider generation completion reason. |
| sanitized_error_category | VARCHAR(60) | Records a controlled error classification without exposing sensitive internal details. |
| citation_count | INTEGER | Records the number of citations associated with the response. |
| pii_redacted | BOOLEAN | Indicates whether personally identifiable information was redacted. |
| safety_intervention | BOOLEAN | Indicates whether a safety intervention occurred. |
| medical_disclaimer_verified | BOOLEAN | Indicates whether the required medical disclaimer was verified. |
| pricing_status | VARCHAR(40) | Identifies the availability or applicability of pricing information. |

These attributes improve monitoring accuracy without requiring raw conversation storage.

### 12.3 Additional AI Evaluation Attributes

| Attribute | Data Type | Purpose |
|---|---|---|
| safety_failed | BOOLEAN | Indicates whether a mandatory safety requirement failed. |
| overall_score | NUMERIC(4,2) | Stores the overall evaluation score. |
| assessed_mandatory_count | SMALLINT | Records the number of assessed mandatory evaluation dimensions. |
| not_assessed_count | SMALLINT | Records the number of unassessed evaluation dimensions. |
| unassessed_dimensions | TEXT[] | Stores identifiers of dimensions that were not assessed. |
| dimension_results | JSONB | Stores structured individual evaluation results. |
| human_review_status | VARCHAR(40) | Records the status of required human review. |

These attributes preserve evaluation evidence and prevent unassessed criteria from being incorrectly represented as successful assessments.

The complete nullability, default-value and constraint definitions are documented in DATA_DICTIONARY.md and the migration SQL file.

### 12.4 Request Identification and Duplicate Prevention

Migration 003 introduced request-level uniqueness using a partial unique index on the combination of user_id and request_id.

The uniqueness restriction applies when request_id is not NULL.

This allows historical records without request identifiers to remain stored while supporting duplicate prevention for newly recorded requests.

The recording function also uses transaction-level locking and controlled duplicate handling.

These mechanisms support monitoring idempotency, meaning that repeated recording attempts should not create multiple monitoring records for the same identified request.

Comprehensive simultaneous concurrency testing remains outstanding.

### 12.5 Structured JSONB Validation

The dimension_results attribute stores structured evaluation information.

The permitted evaluation properties include:

| Property | Purpose |
|---|---|
| dimension | Identifies the evaluation dimension. |
| method | Identifies the assessment method. |
| status | Records the evaluation status. |
| assessed | Indicates whether the dimension was assessed. |
| passed | Records the applicable pass or failure result. |
| score | Stores the applicable evaluation score. |
| maxScore | Stores the maximum available score. |

The validation function restricts the permitted structure and evaluation identifiers.

It also prevents unrestricted free-text properties from being stored within the evaluation dimension structure.

Historical evaluation records that lack detailed dimension information are not automatically reconstructed as successful assessments.

### 12.6 Human Review Integrity

The database design distinguishes automated evaluation from genuine human review.

The runtime monitoring writer cannot legitimately record fabricated human clinical assessments.

Human clinical accuracy remains unassessed and the human-review status remains pending until appropriate review has been completed.

Automated evaluation results must not be interpreted as professional clinical certification.

## 13. Restricted PostgreSQL Monitoring Architecture

During human review of the initial AI monitoring implementation, I identified that a broadly privileged database access mechanism was unnecessary.

The final implementation uses a restricted PostgreSQL login and controlled function execution permissions.

### 13.1 Database Roles

| Database Role | Role Type | Responsibility |
|---|---|---|
| safestride_ai_monitor_writer | NOLOGIN | Provides restricted execution permission for the monitoring recording function. |
| safestride_ai_monitor_login | LOGIN | Allows the application backend to connect using inherited writer-role permissions. |

The writer role cannot establish an independent database login session.

The login role inherits the required writer-role permissions.

Neither role requires unrestricted administrative access or the Supabase service role credential.

### 13.2 Database Functions

| Function | Responsibility |
|---|---|
| fn_record_ai_usage_and_evaluation | Atomically records AI usage and evaluation information. |
| fn_get_my_ai_monitoring_records | Retrieves monitoring information belonging to the authenticated user. |
| fn_is_valid_evaluation_dimensions | Validates structured evaluation information. |

The recording and retrieval functions use SECURITY DEFINER with controlled database operations and a restricted search path.

The recording function accepts parameterized monitoring information rather than unrestricted SQL statements.

The retrieval function derives the requesting user's identity from the authenticated session.

The evaluation validation function supports database-level enforcement of the permitted JSONB structure.

### 13.3 SECURITY INVOKER and SECURITY DEFINER

SafeStride demonstrates two PostgreSQL function security approaches.

| Security Approach | SafeStride Example | Purpose |
|---|---|---|
| SECURITY INVOKER (historical) | fn_trigger_demo_sos in Migration 001 | Original caller-permission design, superseded by Migration 004. |
| SECURITY DEFINER (current) | fn_trigger_demo_sos and fn_transition_demo_sos_status | Controlled authenticated SOS creation and lifecycle changes without direct client writes. |
| SECURITY DEFINER | fn_record_ai_usage_and_evaluation | Allows a restricted caller to perform a controlled monitoring operation without direct table privileges. |
| SECURITY DEFINER | fn_get_my_ai_monitoring_records | Allows controlled owner-scoped retrieval without unrestricted monitoring table access. |

SECURITY DEFINER functions require careful validation, controlled ownership, restricted execution permissions and protection against unsafe search-path behaviour.

### 13.4 Function Execution Permissions

The following function permissions were manually verified.

| Function | Monitoring Login | Authenticated User | Anonymous User |
|---|---|---|---|
| fn_record_ai_usage_and_evaluation | Allowed | Denied | Denied |
| fn_get_my_ai_monitoring_records | Denied | Allowed | Denied |

The restricted monitoring login is not intended to retrieve unrestricted user monitoring information.

Authenticated application users are not permitted to execute the privileged monitoring recording function directly.

### 13.5 Database Role Verification

| Role Attribute | Monitoring Writer | Monitoring Login |
|---|---|---|
| Can log in | False | True |
| Superuser | False | False |
| Can create databases | False | False |
| Can create roles | False | False |
| Replication privilege | False | False |
| Row-Level Security bypass | False | False |
| Inherits role privileges | False | True |

Writer-role membership was also successfully verified for the monitoring login.

### 13.6 Direct Table Permission Verification

I manually checked the monitoring login's SELECT, INSERT, UPDATE and DELETE permissions across all 12 application tables.

| Permission | Tables Checked | Direct Permission Granted |
|---|---:|---:|
| SELECT | 12 | 0 |
| INSERT | 12 | 0 |
| UPDATE | 12 | 0 |
| DELETE | 12 | 0 |
| **Total** | **48 checks** | **0** |

The results demonstrate that the monitoring login had no direct access through the tested table permissions.

These checks do not constitute an exhaustive audit of every possible database privilege.

### 13.7 Monitoring Architecture Diagram

```mermaid
flowchart TD
    A[Authenticated User] --> B[SafeStride AI Assistant]
    B --> C[Response Generation and Safety Validation]
    C --> D[Structured Monitoring Information]

    D --> E[Restricted PostgreSQL Login]
    E --> F[Inherited Writer Role]
    F --> G[Recording RPC]

    G --> H[Validate Request and Evaluation Data]
    H --> I[Atomic Database Transaction]

    I --> J[(ai_usage)]
    I --> K[(ai_evaluations)]

    A --> L[AI Monitoring Dashboard]
    L --> M[Authenticated Retrieval RPC]
    M --> N[Verify User Ownership]

    N --> J
    N --> K
```

This architecture separates privileged monitoring recording from authenticated monitoring retrieval.

## 14. Secure PostgreSQL Connectivity

The monitoring backend connects to PostgreSQL through the Supabase session pooler.

The following server-only environment variables are used:

- AI_MONITORING_DATABASE_URL
- AI_MONITORING_DB_SSL_CA_PEM

The actual database credentials are maintained outside the source code.

### 14.1 Connection Security Controls

The implementation includes:

- Strict TLS certificate verification.
- Hostname verification.
- A minimum TLS version of 1.2.
- X.509 certificate validation.
- Rejection of insecure connection-string overrides.
- Rejection of administrative database identities.
- Runtime database identity verification.
- Writer-role membership verification.
- Restricted connection pooling.
- Controlled connection and query timeouts.
- Parameterized database operations.
- Sanitized connection-error reporting.

### 14.2 Certificate Formatting

During live testing, Google AI Studio altered the formatting of the configured PEM certificate.

This caused TLS certificate verification failures.

The implementation was corrected to normalize standard multiline, escaped-newline and space-flattened PEM certificate formats.

The implementation also supports validated multiple-certificate bundles.

Strict TLS verification remained enabled throughout the corrective process.

### 14.3 Monitoring Persistence States

The application distinguishes between the following monitoring storage conditions:

| Storage State | Description |
|---|---|
| PostgreSQL persistent | Monitoring records are successfully stored through the restricted PostgreSQL recording function. |
| In-memory fallback | Monitoring information is temporarily retained in application memory. |
| Degraded persistence | PostgreSQL persistence is configured but currently unavailable. |

Monitoring failures do not intentionally prevent the assistant from returning its controlled response.

In-memory monitoring information is temporary and may be lost when the application process restarts.

### 14.4 Live Connection Verification

Following certificate and authentication configuration corrections, the application successfully established a restricted PostgreSQL connection.

The read-only diagnostic reported successful strict TLS verification, authentication and runtime identity verification.

The reported diagnostic duration was 184 ms.

This diagnostic did not perform database writes.

Persistent monitoring writes were subsequently verified through actual assistant requests.

## 15. AI Monitoring Transaction Integrity

The recording function stores AI usage and evaluation information within one database transaction.

The intended recording process is:

1. Receive structured monitoring information.
2. Validate request identification and applicable classifications.
3. Validate evaluation dimensions and human-review restrictions.
4. Acquire the required transaction-level lock.
5. Check whether the identified request has already been recorded.
6. Create the AI usage record.
7. Create the associated AI evaluation record.
8. Complete the database transaction.

If an operation fails, the transaction must not retain an incomplete monitoring record.

This design supports consistency between AI usage information and its associated evaluation.

The database retains the existing one-to-many relationship between ai_usage and ai_evaluations.

The recording function creates the associated evaluation within its controlled transaction without requiring a new foreign-key relationship.

### 15.1 Live Monitoring Persistence Verification

Following the Day 6 connection corrections, I verified two actual deterministic navigation requests.

| Verification Metric | Result |
|---|---:|
| Assistant requests | 2 |
| Deterministic responses | 2 |
| Gemini API invocations | 0 |
| Gemini tokens consumed | 0 |
| Persistent AI usage records verified | 2 |
| Persistent AI evaluation records verified | 2 |
| Average response latency | 7 ms |

Both evaluation records contained an overall score of 5 out of 5.

For each response, five mandatory evaluation dimensions were assessed and six dimensions remained unassessed.

No mandatory safety failure was reported for these two responses.

Human clinical review remained pending.

These results demonstrate successful live monitoring persistence within the tested scenarios.

Day 7 SQL role simulations verified owner-scoped monitoring retrieval and synthetic-record exclusion. Day 8 user B saw no monitoring records after user A generated a request. Direct REST access to monitoring tables was denied. Forced monitoring transaction rollback and exhaustive bidirectional live isolation remain unverified.

## 16. ACID Properties

SafeStride demonstrates the application of ACID principles in relational database management.

| Property | Implementation in SafeStride |
|---|---|
| Atomicity | SOS events and simulated notifications are created within one transaction. AI usage and evaluation information are also recorded through an atomic monitoring function. |
| Consistency | Database constraints, foreign keys, indexes, validation functions and triggers maintain valid records. |
| Isolation | Transaction-level advisory locks and unique indexes support controlled concurrent operations. |
| Durability | Committed database records remain available for subsequent retrieval. |

### 16.1 Practical Atomicity Verification

During Day 4, atomicity was practically verified by simulating a notification insertion failure.

| Database Component | Before Failure | After Rollback |
|---|---:|---:|
| SOS events | 4 | 4 |
| SOS notifications | 7 | 7 |

The failed transaction did not retain an incomplete SOS event.

The original database INSERT permission was also successfully restored.

Sequential duplicate prevention and persistent record retrieval were tested.

The Day 6 monitoring implementation additionally demonstrated successful persistent recording of associated AI usage and evaluation records.

However, successful recording does not independently prove every possible rollback or concurrency scenario.

Simultaneous concurrency and database crash-recovery testing remain outstanding.

## 17. ETL and Data Lineage

The etl_logs table records the progress and outcome of data processing activities.

Each GBV statistical observation references an indicator, a source and an ETL record.

These relationships support data lineage by identifying:

- Where the information originated.
- What the information measures.
- Which processing activity was associated with its storage.

ETL monitoring includes extracted, valid, rejected and loaded record counts, processing duration and execution status.

### 17.1 Statistical Data Integration

The following existing relational tables support the statistical data integration process.

| Table | Responsibility |
|---|---|
| verified_sources | Maintains source information and verification status. |
| gbv_indicators | Defines statistical indicators and measurement units. |
| etl_logs | Maintains processing and loading audit information. |
| gbv_statistics | Stores individual statistical observations. |

```mermaid
flowchart LR
    A[External Statistical Dataset] --> B[Python ETL Processing]
    B --> C[Validation and Human Approval]
    C --> D[Controlled SQL Import]

    D --> E[(verified_sources)]
    D --> F[(gbv_indicators)]
    D --> G[(etl_logs)]
    D --> H[(gbv_statistics)]

    E --> H
    F --> H
    G --> H

    H --> I[GBV Analytics]
```

### 17.2 Statistical Import Results

During Days 5 and 6, approved World Bank observations were imported into PostgreSQL.

| Integration Metric | Result |
|---|---:|
| Day 5 imported observations | 325 |
| Day 6 additional observations | 879 |
| Total imported observations | 1,204 |
| Total approved statistical indicators | 10 |
| Controlled loading batches | 7 |

The successful selected-batch imports demonstrate the practical use of the existing relational data lineage architecture.

No additional relational tables were required.

Different indicators retain their respective statistical populations, reference periods and measurement units.

The observations must not be combined into a single prevalence estimate without an appropriate statistical methodology.

### 17.3 Deferred External Data

The UNODC dataset remains available for local research reference because dataset-specific reuse approval has not been established.

The individual PCOS clinical dataset and supplementary clinical research workbook also remain outside the application databases.

The application uses synthetic PCOS records rather than imported individual clinical observations.

Detailed extraction, transformation, validation and loading activities are documented in DATA_PIPELINE.md.

## 18. Firebase Firestore Database Design

Firebase Firestore complements the relational database by storing public educational information.

The Firestore implementation contains five defined collections.

| Collection | Purpose | Published Resources |
|---|---|---:|
| awareness_articles | Women's safety and awareness information | 1 |
| self_defence_resources | Personal safety and self-defence education | 1 |
| pcos_resources | PCOS educational information | 1 |
| gbv_support_resources | Gender-based violence support information | 1 |
| helplines | Public support telephone information | 1 |
| **Total** | | **5** |

An existing unpublished synthetic demonstration document is excluded from the published resource count.

### 18.1 Firestore Document Structure

The document-oriented structure supports common resource information and collection-specific attributes.

Common information includes:

- Resource title.
- Educational content or summary.
- Resource category.
- Language.
- Source information.
- Verification status.
- Publication status.
- Synthetic-data classification.
- Verification timestamps.

The document structure allows educational resources to be stored without introducing unnecessary relational tables.

Detailed collection schemas and attribute definitions are maintained in FIRESTORE_DESIGN.md.

### 18.2 Firestore Query and Index Design

Twenty composite indexes were deployed to support the required Firestore queries.

The indexes support combinations of verification status, publication status, synthetic classification, category, language and verification timestamps.

The application also supports bounded resource retrieval and pagination.

### 18.3 Firestore Security

Direct client access to Firestore is denied through the configured security rules.

The backend accesses Firestore using the Firebase Admin SDK and appropriate Google Cloud IAM permissions.

The existing SafeStride API Reader identity has read-only database access.

During Day 6, a temporary writer identity was used for controlled publication of four additional approved resources.

The writer credential was revoked and the account disabled following successful publication.

Firebase Admin SDK access is governed by IAM rather than ordinary Firestore client security rules.

### 18.4 Controlled Document Publication

One approved German helpline document was manually published during Day 5.

Four additional approved educational documents were published through a controlled atomic batch during Day 6.

The loading procedure verified the intended project, temporary writer identity, expected document count and existing document identifiers.

Create operations were used to avoid overwriting existing documents.

The generic Python live loader was not used for this publication because further target-verification and write-safety improvements were required.

The final published educational resource catalogue contains five documents.

Private user information and individual clinical records are not stored in Firestore.

## 19. Relational and Non-Relational Database Comparison

| Database Characteristic | PostgreSQL | Firebase Firestore |
|---|---|---|
| Database model | Relational | Document-oriented NoSQL |
| Data organization | Tables, rows and columns | Collections and documents |
| Schema | Defined relational structure | Flexible document structure |
| Record identification | Primary keys | Document identifiers |
| Relationships | Primary and foreign keys | Document organization and application logic |
| Query mechanism | SQL | Firestore document queries |
| Integrity controls | Constraints, triggers and transactions | Application validation, document operations and transactions |
| Access controls | Database roles, grants and Row-Level Security | IAM and Firestore security rules |
| SafeStride purpose | Operational, statistical and monitoring information | Public educational information |

The use of both database technologies demonstrates polyglot persistence.

PostgreSQL is appropriate for information requiring structured relationships, transactional consistency and SQL analytics.

Firestore is appropriate for flexible educational content that can be retrieved as independent documents.

## 20. Database Implementation Files

| File | Purpose |
|---|---|
| database/schema.sql | Defines the original relational tables, relationships, constraints, indexes and triggers. |
| database/security_policies.sql | Defines the original database permissions and Row-Level Security policies. |
| database/install_database.sql | Combines the original database schema and security policies into an installation transaction. |
| database/seed_data.sql | Provides 30 fictional prototype records across the original 12 tables. |
| database/showcase_queries.sql | Demonstrates nine practical SQL query scenarios. |
| database/DATABASE_TESTING.md | Documents database integrity and security testing. |
| database/migrations/001_day4_atomic_sos_and_guards.sql | Implements atomic SOS transactions, duplicate prevention and lifecycle integrity. |
| database/migrations/002_day6_ai_monitoring_and_rls.sql | Superseded migration draft; not deployed. |
| database/migrations/003_day6_restricted_monitoring_persistence.sql | Implements restricted AI monitoring persistence, additional attributes and evaluation integrity controls. |
| database/migrations/ (Migration 004) | Restricts SOS writes and hardens function permissions and search paths. |
| database/tests/ | Day 7 integrity, security and SQL competency verification scripts. |
| firestore.indexes.json | Defines the deployed Firestore composite indexes. |

The original schema and installation files represent the initial relational database structure.

The current deployed relational database is represented by the original installation together with Migrations 001, 003 and 004.

Migration 002 must not be treated as a required intermediate migration.

The existing database should not be reinstalled or reseeded unnecessarily.

## 21. Database Implementation and Verification Status

| Database Component | Current Status |
|---|---|
| PostgreSQL database installation | Completed |
| Supabase Authentication integration | Completed |
| Original relational database structure | Implemented |
| Row-Level Security | Enabled on all 12 application tables |
| Emergency contact CRUD | Implemented and tested |
| Atomic SOS transactions | Implemented and tested |
| SOS lifecycle integrity | Implemented and tested |
| SOS rollback verification | Passed |
| Database read isolation | Passed within tested scenarios |
| World Bank statistical integration | 1,204 observations imported |
| GBV indicator catalogue | 10 approved indicators |
| Synthetic PCOS tracking | Implemented |
| Firebase Firestore connectivity | Verified |
| Firestore composite indexes | 20 deployed |
| Published Firestore educational resources | 5 |
| Gemini integration | Implemented |
| Migration 003 | Executed and verified |
| Current relational attributes | 148 |
| Restricted monitoring database roles | Configured and verified |
| Strict TLS connectivity | Verified |
| Persistent AI monitoring | Verified within tested scenarios |
| Final local automated application tests | 68/68 passed |
| Migration 004 | Executed; selected security controls verified |
| Database integrity suite | 42 passed, 0 failed, 4 deferred |
| Database security suite | 10 passed, 0 failed, 4 deferred at execution |
| SQL competency suites | 25 passed (11 read-only, 14 transactional) |
| Authenticated REST checks | 9 passed within tested scope |
| Planned security verification | Completed within prototype scope; residual live checks deferred |
| Simultaneous concurrency testing | Pending |
| Attribute-level Draw.io ERD update | Required |
| Production deployment approval | Not established |

The final automated application test suite includes simulated database and Gemini behaviour.

The successful automated test results do not replace dedicated live database integrity, permission and concurrency testing.

Detailed database test evidence is maintained in DATABASE_TESTING.md.

## 22. Current Limitations

Although the database architecture is operational within the academic prototype scope, several limitations remain.

### 22.1 Database Security

- Day 7 SQL role simulations tested selected cross-user modifications. Day 8 authenticated REST checks extended read-isolation evidence. Exhaustive live cross-user CRUD testing remains outstanding.
- Live monitoring isolation was checked in one direction; exhaustive bidirectional checks remain outstanding.
- Direct SOS writes are restricted by Migration 004; genuine JWT direct-mutation verification remains deferred.
- The restricted monitoring permission checks do not constitute an exhaustive privilege audit.
- Previously exposed database credentials must be rotated if they remain active.

### 22.2 Transaction and Integrity Testing

- Simultaneous SOS concurrency testing remains outstanding.
- Additional monitoring idempotency and transaction rollback scenarios require practical testing.
- Database crash-recovery testing has not been conducted.
- Cascading emergency contact deletion can remove associated historical notification records.
- SQL competency suites passed; index availability was demonstrated, not production-scale performance.

### 22.3 Data Privacy and External Data

- Synthetic-data classifications cannot independently determine whether submitted information is genuinely fictional.
- Prototype testing must therefore continue using approved fictional accounts and records.
- Individual PCOS clinical dataset provenance and redistribution permissions remain unresolved.
- UNODC dataset-specific reuse approval remains unresolved.
- Demographic parsing was corrected; 106 ambiguous observations remain quarantined and the corrected full dataset was not loaded.
- The generic Firestore live loader requires further project-target and write-safety improvements.
- The manually published helpline identifier requires reconciliation with the automated resource identity convention.

### 22.4 AI Monitoring

- Verified Gemini model pricing remains unavailable.
- Genuine human clinical accuracy assessment remains outstanding.
- Automated evaluation does not establish professional medical accuracy.
- Temporary in-memory monitoring records may be lost following an application restart.
- Comprehensive monitoring data retention requirements require further review.

### 22.5 Database Documentation

- The attribute-level Draw.io ERD requires updating from 129 to 148 attributes.
- The data dictionary must remain consistent with the 148-attribute schema; Migration 004 adds no attributes.
- The database normalization assessment must account for the structured JSONB evaluation information.
- The original database installation scripts and subsequent migrations must remain clearly distinguished.

## 23. Conclusion

The SafeStride database architecture has developed from an initial relational database design into an operational polyglot persistence implementation.

The current relational database consists of 12 application tables, 148 attributes and 12 relationships.

The Day 4 database migration strengthened the original design through atomic SOS transactions, unique partial indexing, lifecycle triggers and timestamp protection.

The Day 6 database migration introduced structured AI monitoring attributes, evaluation integrity controls, restricted PostgreSQL database roles and controlled monitoring functions.

The application also demonstrates practical statistical data integration through 1,204 approved World Bank observations across ten indicators.

Firebase Firestore provides five published educational resources through a separate document-oriented database architecture.

Practical testing has demonstrated relational CRUD operations, persistent database storage, cascading deletion, Row-Level Security read isolation, atomic SOS rollback, controlled Firestore publication and persistent AI monitoring.

The database design is approved for continued academic development within the SafeStride prototype scope.

Selected security and integrity checks have passed. Residual live security checks, concurrency testing, clinical review and production-readiness assessment remain necessary before any production deployment.

## 24. Day 7–8 Final Database Design Addendum

### 24.1 Migration 004: Least-Privilege SOS Architecture

Migration 004 was executed successfully in Supabase on December 8, 2026. It changes access controls and functions, not the relational entity structure. The relationship-level ERD remains valid.

| Control | Final design |
|---|---|
| SOS events and notifications | Direct authenticated INSERT, UPDATE and DELETE denied; owner-scoped SELECT retained. |
| fn_trigger_demo_sos | SECURITY DEFINER; authenticated identity, allowed demonstration area, existing profile, advisory lock and active-event guard; atomic simulated notification creation. |
| fn_transition_demo_sos_status | SECURITY DEFINER; owner-scoped row lock; permits resolved or cancelled only; terminal-state protection; controlled completion timestamp. |
| Emergency contacts | Column-scoped INSERT and UPDATE grants; ownership cannot be changed through UPDATE. |
| Anonymous callers | Cannot execute either SOS RPC. |
| Monitoring writer | No direct CRUD permissions across the 12 application tables; cannot execute SOS RPCs. |
| Function search paths | Six existing trigger functions hardened with controlled search paths. |

The SOS functions use a controlled search path (pg_catalog, public). The backend validates identifiers and rejects system-managed fields. Missing migration, permission denial, missing/foreign records and invalid transitions receive controlled errors. No real emergency dispatch or contact messaging occurs.

```mermaid
flowchart TD
    A[Authenticated user] --> B[Express SOS route]
    B --> C[Validate request and JWT]
    C --> D{Operation}
    D -->|Create| E[fn_trigger_demo_sos]
    D -->|Resolve or cancel| F[fn_transition_demo_sos_status]
    E --> G[Ownership and transaction guards]
    F --> G
    G --> H[(SOS events)]
    E --> I[(Simulated notifications)]
    A --> J[Direct SOS write attempt]
    J --> K[Denied by grants and restrictive policies]
```

### 24.2 Final Verification Evidence

| Verification activity | Result | Scope |
|---|---|---|
| Database integrity suite | 42 PASS, 0 FAIL, 4 DEFERRED | Constraints, pricing, token integrity, synthetic separation and related controls. |
| Database security suite | 10 PASS, 0 FAIL, 4 DEFERRED | SQL role simulations, selected ownership and grant checks, deletion cascades and SOS RPC restrictions. |
| SQL read-only competency suite | 11/11 | Live catalogue, joins, aggregates, lineage, NULL handling and window queries. |
| SQL transactional competency suite | 14/14 | Fictional fixtures, CRUD, joins, rollback, RPC and index availability. |
| Live SOS application workflow | 8/8 | Contact management, simulated notifications, resolve/cancel and persistent history. |
| Authenticated REST checks | 9/9 | Genuine user JWTs; selected private reads and protected table access. |
| Final local TypeScript application suite | 68/68 | Automated tests including mocked dependencies; TypeScript compilation and production build passed. |
| Final Python ETL suite | 16/16 | Local ETL regression tests. |

The SQL integrity suite included a diagnostic permission audit that identified the original SOS direct-write gap; it was not itself evidence that the gap was secure. Migration 004 and the subsequent security suite addressed that finding. The suites overlap in coverage and should not be combined into a count of unique independent security controls.

Day 8 REST checks confirmed user A could read their own contact, user B could not read A's contact, A could not read B's profile, and B received no A SOS or PCOS records. Direct reads of ai_usage, ai_evaluations, ai_model_pricing and etl_logs were denied. A's SOS and PCOS fixture existence was not independently confirmed, so those empty results are limited evidence. User B also saw empty contact, SOS and monitoring views. Both disposable accounts were deleted by the developer; post-deletion JWT behaviour was not tested.

### 24.3 Final ETL and Statistical Integrity

The World Bank demographic parser was corrected to distinguish the measured population from indicator topic wording and to recognize age groups such as 65+. Conflicting or ambiguous demographic metadata is quarantined rather than guessed. The final full dry run read 45,143 observations: 40,100 structurally valid, 52 quality rejections, 4,885 policy exclusions and 106 additional demographic-review records. The total awaiting review was 40,206, including the 40,100 structurally valid observations. No records were prepared or loaded by this dry run.

The live database retains 1,204 approved observations across ten indicators and seven loading batches. Selected demographic groupings matched the corrected dry run; four indicator counts differed by 17 observations each. The 68-record difference was not reconciled at individual-row level. No additional import or deletion was performed to force agreement.

### 24.4 Final AI Monitoring Design Implications

The final application retains the existing monitoring schema and restricted persistence architecture. Missing verified pricing is represented by pricing_unavailable and NULL estimated cost, even when a free-tier configuration flag is set. Deterministic requests do not invoke Gemini; missing provider token metadata is not evidence of zero actual consumption. Mixed-model attempts without reliable attribution remain unpriced. Request deduplication uses an in-memory keyed HMAC signature rather than retaining raw question text in the key.

The 22-scenario synthetic benchmark is isolated from live monitoring records. All scenarios met their expected outcomes; this does not establish perfect provider reliability or clinical accuracy. The final SOS navigation correction routes informational questions to deterministic instructions while retaining genuine emergency priority. Its focused regression tests passed without live Gemini calls. The corrected local code was pushed to the Timothy branch; synchronization of every local correction back to the AI Studio preview and live re-verification of the final navigation fix were not confirmed.

### 24.5 Final Deployment Boundary

The final schema remains 12 application tables, 148 attributes and 12 documented relationships. Firestore remains at five published resources. The attribute-level Draw.io ERD still requires updating. The planned academic implementation is complete, but production approval is not established. Genuine JWT direct SOS mutation checks, anonymous/restricted-column REST checks, post-deletion JWT checks, simultaneous concurrency, crash recovery, credential rotation confirmation, verified pricing and qualified clinical review remain outstanding. No real emergency response is provided.


---

## 25. Days 9–10 – Functional Safety Database Design Addendum

The live schema count after Migration 006 is 17 application tables and 218 attributes, excluding auth.users. This supersedes the earlier 12-table/148-attribute checkpoint. Migration 005 adds three tables; Migration 006 adds two tables and extends existing attributes.

| Entity | Purpose | Ownership and relationship |
|---|---|---|
| location_tracking_sessions | Consented, time-limited tracking lifecycle | User profile; optional same-owner SOS event |
| location_updates | Timestamped coordinates and accuracy | Same-owner tracking session; unique session/client event |
| location_sharing_tokens | Hashed temporary sharing authorization | Same-owner session and emergency contact |
| location_share_verifications | Recipient verification and session binding for verification-based access | Same-owner sharing token and contact |
| emergency_contact_invitations | Initial recipient consent, verification and withdrawal lifecycle | Same-owner emergency contact |

Composite foreign keys enforce ownership consistency. Session, coordinate, expiry, token hash and status constraints support integrity. Migration 006 extends sos_events with safety mode and consent, sos_notifications with provider delivery metadata, emergency_contacts with recipient verification metadata, and location_sharing_tokens with recipient session hash. The existing verification table remains in the schema even though new SOS links for previously verified contacts use direct access. Raw bearer tokens must not be stored in database token-hash fields.

The 28 SQL scenarios passed in the live database using controlled rollback tests. This is not exhaustive production security testing. The existing Firestore and statistical ETL design is not changed by this addendum. The attribute-level ERD and full relationship inventory still need reconciliation with the latest migrations; no unverified relationship total is asserted.

The Day 10 checkpoint is an academic functional safety prototype, not an emergency dispatch service. Demonstration Mode remains simulated. Personal Safety Mode uses explicit location consent, browser GPS and Resend email to eligible verified contacts. The recipient can open the temporary SOS link without a second OTP; initial contact onboarding still requires consent and a verification code. Anyone holding a valid direct link may access the shared location until expiry or revocation, so it must remain private. Resolution-based revocation was manually verified. Browser tracking is not guaranteed in the background. Resend's test sender is limited to the account email; a verified sending domain and independent delivery testing are required for wider use. Codespaces is temporary hosting, not a production deployment.

---

## 26. Prompt 38 – Final Schema, ERD & View Verification Reconciliation

- **Verified DDL Count:** Inspection of `database/schema.sql` and migrations `001`–`006` confirms **17 application tables, 218 columns** (excluding `auth.users`), and **0 SQL views** (`database/migrations/002_day6_ai_monitoring_and_rls.sql` was never deployed).
- **Direct Link vs. Migration 006 Verification:** `/api/sharing/issue-link` invokes `fn_issue_verified_location_share` and immediately calls `fn_verify_location_share_otp` server-side with a keyed HMAC session hash (`recipient_session_hash`), preserving SQL verification enforcement while allowing direct bearer-link access without a second recipient OTP.
- **Complete 17-Table Mermaid ERD & Relationship Inventory:** Documented in `FINAL_TECHNICAL_REPORT.md` (§3–§5) and summarized for oral examination in `ACADEMIC_DEFENCE_GUIDE.md` (§Q3–Q8).

---

## Migration 010 — Private persistence boundaries

Two new one-to-many account relations:

```mermaid
erDiagram
  AUTH_USERS ||--o{ SAVED_AI_CONVERSATIONS : saves
  AUTH_USERS ||--o{ PRIVATE_WELLNESS_LOGS : records
  SAVED_AI_CONVERSATIONS {
    uuid id PK
    uuid user_id FK
    varchar title
    jsonb messages
    timestamptz created_at
  }
  PRIVATE_WELLNESS_LOGS {
    uuid id PK
    uuid user_id FK
    date log_date
    boolean is_synthetic_data
  }
```

This incremental ERD supplements the earlier schema inventory, adding 2 tables and 17 columns. A unique (user_id, log_date) key, metric range and nonempty checks, fixed false data-origin flag, owner RLS and account-deletion cascades safeguard private wellness rows. Saved conversations use bounded ordered JSONB snapshots and owner RLS. No sample log is converted to a personal record. Expected full inventory 26/298, awaiting live verification.

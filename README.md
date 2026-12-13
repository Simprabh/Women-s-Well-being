# Women's-Well-being (SafeStride)

# Project Background

After much deliberation on how we can help the world, our group decided to work on women's well-being. Among the key things that led to our decision was violence against women. According to the United Nations, about 840 million women globally have experienced violence, which is about 1 in every 3 women. With this in mind, we decided to come up with a digital product (webpage or App) that will offer educational resources and access to emergency support information for women in need. SafeStride implements a demonstration SOS workflow rather than real emergency dispatch.

As part of my individual contribution to the group project, I am developing a web application called SafeStride, which incorporates similar features but uses a different design, layout and system architecture.

# Project Objectives

- Improve access to women's safety information.
- Provide an emergency SOS feature.
- Provide self-defence educational resources.
- Promote awareness of gender-based violence (GBV).
- Support women's health awareness, particularly PCOS.
- Provide access to relevant support organizations.
- Demonstrate relational and non-relational database technologies.
- Evaluate the effectiveness, safety and cost of AI-generated outputs.

# Main Features

| Feature | Description |
|---|---|
| Emergency SOS | Allows authenticated users to manage emergency contacts, create demonstration SOS events, generate simulated notifications and retrieve SOS history. |
| Self-Defence | Provides educational resources on personal safety and self-defence. |
| Education and Awareness | Provides information about women's safety, rights and well-being. |
| Women's Health | Provides PCOS educational information and personal symptom tracking. |
| GBV Support | Helps users find relevant support organizations and resources. |
| AI Assistant | Provides AI-generated educational information and guidance. |

The application also includes registration, login, a user dashboard and profile management.

# Technology Stack

| Technology | Purpose | Current status |
|---|---|---|
| React | Frontend application | Implemented |
| TypeScript | Application development | Implemented |
| Tailwind CSS | User interface styling | Implemented |
| Node.js | Backend runtime | Implemented |
| Express | Backend API | Implemented |
| PostgreSQL | Relational database | Connected and operational |
| Supabase | Hosted PostgreSQL database | Connected and operational |
| Supabase Authentication | User authentication | Operational |
| Firebase Firestore | NoSQL educational resource database | Connected and operational |
| Firebase Admin SDK | Backend Firestore connectivity | Implemented |
| Python | External ETL processing | Implemented |
| Pandas | External data processing | Implemented |
| Openpyxl | Excel data processing | Implemented |
| Gemini API | AI assistant | Implemented |
| Google AI Studio | AI-assisted development | In use |
| GitHub | Version control | In use |
| VS Code | Local development | In use |

# System Architecture

```mermaid
flowchart TD
    A[SafeStride Users] --> B[React and TypeScript Frontend]
    B --> C[Node.js and Express Backend]

    C --> D[Supabase Authentication]
    C --> E[(PostgreSQL)]
    C --> F[Firebase Admin SDK]
    F --> G[(Firebase Firestore)]

    E --> H[User Profiles]
    E --> I[Emergency Contacts and SOS Records]
    E --> J[PCOS Records]
    E --> K[GBV Statistics]
    E --> L[ETL and AI Monitoring Records]

    G --> M[Awareness Resources]
    G --> N[Self-Defence Resources]
    G --> O[PCOS Educational Resources]
    G --> P[GBV Support Resources]
    G --> Q[Helplines]

    R[External Statistical Datasets] --> S[Python ETL Pipeline]
    T[Public Educational Sources] --> S
    S --> U[Validation and Human Approval]

    U --> V[Controlled SQL Import]
    V --> E

    U --> W[Controlled Firestore Loading Plan]
    W --> G

    X[Authorized Administrator] --> G

    C --> Y[Gemini API]
    C --> Z[Restricted monitoring RPC]
    Z --> E
```

The architecture distinguishes operational user information, external statistical information, public educational resources and AI functionality.

# Database Technologies

### PostgreSQL - Relational Database

PostgreSQL serves as the primary relational database for SafeStride and is hosted through Supabase.

The database was designed during Day 2, successfully installed and connected to the application during Day 3, and extended with additional database integrity and security controls during Days 4, 6 and 7.

| Database Component | Result |
|---|---:|
| Application tables | 12 |
| Database attributes | 148 |
| Database relationships | 12 |
| Tables with Row-Level Security | 12 |
| Original security policies (Day 3 baseline) | 26 |
| Day 7 SOS hardening | Additional restrictive policies; final total not recounted |
| Initial fictional records | 30 |

The database contains the following tables:

- user_profiles
- emergency_contacts
- sos_events
- sos_notifications
- pcos_logs
- verified_sources
- gbv_indicators
- gbv_statistics
- etl_logs
- ai_model_pricing
- ai_usage
- ai_evaluations

Primary keys, foreign keys, database constraints and Row-Level Security are used to maintain data integrity and protect private information.

PostgreSQL currently supports user profile management, emergency contact CRUD operations, demonstration SOS events, simulated notifications, historical SOS records, data persistence, GBV analytics, synthetic PCOS tracking, ETL auditing and AI monitoring.

#### Day 4 Database Migration

The following database components were introduced during Day 4:

| Database Component | Purpose |
|---|---|
| fn_trigger_demo_sos | Creates SOS events and simulated notifications within one database transaction. |
| fn_enforce_sos_status_transition | Enforces valid SOS lifecycle transitions and timestamp protection. |
| uq_sos_events_one_active_per_user | Prevents multiple active SOS events for the same user. |
| trg_sos_events_status_transition | Applies lifecycle integrity checks during SOS record updates. |

The migration was manually reviewed, approved, executed and verified in Supabase on December 2, 2026.

The migration did not introduce additional tables, attributes, relationships or Row-Level Security policies.

#### Day 6 Database Migration

Migration 003 was executed in Supabase on December 8, 2026. It added 12 attributes to `ai_usage` and seven to `ai_evaluations`, bringing the schema to 148 attributes without adding tables or foreign-key relationships. Migration 002 was superseded and was not deployed.

The monitoring design uses a restricted login with membership in a NOLOGIN writer role, strict TLS certificate and hostname verification, and a parameterized SECURITY DEFINER recording RPC.

The login has no direct SELECT, INSERT, UPDATE or DELETE privileges on the 12 application tables in the verified checks.

Authenticated users retrieve their own monitoring records through a separate owner-scoped RPC.

Usage and evaluation records are written atomically, with request identifiers supporting duplicate prevention. Raw prompts, replies and conversation history are not stored in monitoring records.

#### Day 7 Database Security Hardening

Migration 004 was executed on December 8, 2026. It restricts direct SOS table mutations, retains authenticated owner-scoped reads and routes demonstration SOS creation and status transitions through guarded SECURITY DEFINER functions. The new `fn_transition_demo_sos_status` RPC validates ownership and permits only valid resolution or cancellation transitions. Emergency contact write permissions are column-scoped, and sensitive trigger functions use restricted search paths. The monitoring writer remains unable to access application tables directly or execute SOS RPCs.

No new application tables, attributes or foreign-key relationships were introduced. The schema remains at 12 tables, 148 attributes and 12 relationships.

### Firebase Firestore – NoSQL Database

Firebase Firestore complements PostgreSQL by storing flexible document-oriented educational resources.

The Firestore database is hosted in Frankfurt, Germany.

| Collection | Purpose | Current status |
|---|---|---|
| awareness_articles | Safety awareness information | One approved resource published; demo excluded |
| self_defence_resources | Personal safety education | One approved resource published |
| pcos_resources | PCOS educational information | One approved resource published |
| gbv_support_resources | Support service information | One approved resource published |
| helplines | Public support telephone numbers | One live document published |

The Firestore implementation contains five defined collection schemas and 20 deployed composite indexes.

Private user information and individual clinical records are not stored in Firestore.

## Why SafeStride Uses Two Database Technologies

| Comparison | PostgreSQL | Firebase Firestore |
|---|---|---|
| Database model | Relational | Document-oriented NoSQL |
| Data structure | Tables, rows and columns | Collections and documents |
| Schema | Defined relational schema | Flexible document structure |
| Relationships | Primary and foreign keys | Document-based organization |
| Main purpose | Operational and statistical information | Public educational resources |
| Access control | Authentication and Row-Level Security | Backend authentication and IAM |
| Data retrieval | SQL and application API | Document queries through application API |

This combination allows SafeStride to use the database technology most appropriate for each type of information.

Using multiple database technologies within one application is known as polyglot persistence.

# Authentication and User Management

SafeStride uses Supabase Auth to manage user authentication and account security.

The authentication system was successfully integrated during Day 3.

The implemented functionality includes:

- Email registration and confirmation.
- Email and password authentication.
- Password recovery.
- Automatic user profile creation.
- User profile retrieval and updating.
- Session management.
- Protected application routes.
- Sign-out functionality.
- Quick Exit functionality.

Passwords are managed by Supabase Auth and are not stored in the application's PostgreSQL user profile table.

Authenticated users can access their own profile information, while unauthorized access to other users' profiles is restricted through Row-Level Security.

Initial authentication and security testing was successfully conducted using fictional test accounts and a temporary registration account.

# Database Relationships

| Entity 1 | Entity 2 | Relationship |
|---|---|---|
| Supabase auth.users | User Profiles | One-to-One (optional profile) |
| User Profiles | Emergency Contacts | One-to-Many |
| User Profiles | SOS Events | One-to-Many |
| User Profiles | PCOS Logs | One-to-Many |
| User Profiles | AI Usage | One-to-Many |
| SOS Events | SOS Notifications | One-to-Many |
| Emergency Contacts | SOS Notifications | One-to-Many |
| Verified Sources | GBV Statistics | One-to-Many |
| GBV Indicators | GBV Statistics | One-to-Many |
| ETL Logs | GBV Statistics | One-to-Many |
| AI Model Pricing | AI Usage | One-to-Many |
| AI Usage | AI Evaluations | One-to-Many |

The relational database design consists of 12 application tables, 148 attributes and 12 relationships, including the relationship with the external Supabase authentication table.

The detailed database structure, attributes, constraints and relationships are documented in DATABASE_DESIGN.md and DATA_DICTIONARY.md.

## Entity Relationship Diagram (ERD)

An Entity Relationship Diagram was developed during Day 2 to illustrate the database tables, primary keys, foreign keys and relationships.

## Database Normalization

The database was designed using the principles of:

- Unnormalized Form (UNF).
- First Normal Form (1NF).
- Second Normal Form (2NF).
- Third Normal Form (3NF).

At the original Day 2 design stage, ten application tables were assessed as satisfying Third Normal Form. Controlled denormalization was retained in sos_notifications and ai_usage to support ownership validation, data integrity and consistent AI monitoring.

The normalization process and its practical examples are documented in DATABASE_NORMALIZATION.md.

Day 6 adds structured JSONB evaluation results with validated dimension keys and statuses. This is a controlled design choice for preserving the evaluation snapshot; the updated normalization analysis is documented separately.

## SQL Implementation

The following database files were prepared during Days 2–7:

| File | Purpose |
|---|---|
| database/schema.sql | Defines the 12 application tables, relationships, constraints, indexes, functions and triggers. |
| database/security_policies.sql | Defines Row-Level Security policies and database access permissions. |
| database/seed_data.sql | Provides 30 initial fictional test records across the application tables. |
| database/showcase_queries.sql | Provides nine practical SQL demonstrations. |
| database/DATABASE_TESTING.md | Documents planned database tests and practical testing results. |
| database/install_database.sql | Combines the database schema and security policies into a single installation transaction. |
| database/migrations/001_day4_atomic_sos_and_guards.sql | Implements atomic SOS transactions, duplicate prevention, lifecycle integrity and timestamp protection. |
| database/migrations/002_day6_ai_monitoring_and_rls.sql | Superseded draft; not deployed. |
| database/migrations/003_day6_restricted_monitoring_persistence.sql | Restricted monitoring RPCs, evaluation attributes and integrity constraints. |
| Migration 004 (database/migrations/) | SOS RPC hardening, restricted grants and lifecycle protection. |
| database/tests/ | Integrity, security, monitoring verification and SQL competency scripts. |

The SQL demonstrations include CRUD operations, joins, aggregate functions, subqueries, Common Table Expressions, window functions, transactions and index-plan checks.

The database installation and fictional sample data scripts were successfully executed in Supabase during Day 3.

The Day 4 SQL migration was successfully executed and verified during Day 4.

## Database Testing

Manual application and PostgreSQL testing were conducted using fictional test accounts and emergency contacts.

| Test | Result |
|---|---|
| Emergency contact CRUD | Passed |
| Contact activation and deactivation | Passed |
| Data persistence | Passed |
| Demonstration SOS creation | Passed |
| Simulated notification generation | Passed |
| Inactive contact exclusion | Passed |
| SOS resolution and cancellation | Passed |
| SOS history retrieval | Passed |
| Cascading deletion | Passed |
| Application-level user isolation | Passed |
| Database-level RLS read isolation | Passed |
| Sequential duplicate SOS prevention | Passed |
| Invalid status transition prevention | Passed |
| Historical timestamp protection | Passed |
| Unauthorized RPC execution rejection | Passed |
| Atomic transaction rollback | Passed |

## Final Database and Security Verification (Days 7–8)

| Verification | Result |
|---|---|
| Database integrity suite | 42 passed, 0 failed, 4 initially deferred |
| Database security suite | 10 passed, 0 failed, 4 live verification groups deferred at that stage |
| Read-only SQL competency suite | 11/11 passed |
| Transactional SQL competency suite | 14/14 passed |
| Manual SOS workflow checks after migration 004 | 8/8 passed |
| Genuine authenticated REST read checks | 9/9 returned PASS |
| Live cross-user UI checks | User B saw no contacts, SOS history or monitoring requests belonging to User A |
| Temporary security accounts | Both deleted by the developer |

The integrity and security suites used transactional fixtures and rollback. SQL role simulation is distinct from genuine JWT authentication. The REST checks confirmed owner contact retrieval, cross-user contact isolation and denial of direct access to ai_usage, ai_evaluations, ai_model_pricing and etl_logs. Cross-user profile, SOS and PCOS queries returned empty results; the presence of corresponding SOS and PCOS fixtures was not independently confirmed. Direct REST mutation checks, anonymous REST checks and post-deletion JWT behavior remain deferred. SQL cascade and pseudonymization checks passed; the live account deletions were confirmed but their database aftermath was not separately queried.

The original integrity suite included a diagnostic PASS that identified excessive SOS privileges; it was not evidence that those privileges were safe. Migration 004 subsequently addressed that finding. Index-plan checks establish index availability, not production performance.

## ACID Properties

SafeStride demonstrates relational database transaction management through the ACID principles.

| ACID Property | Application in SafeStride |
|---|---|
| Atomicity | SOS events and their associated simulated notifications are created within one transaction. |
| Consistency | Primary keys, foreign keys, constraints, unique indexes and lifecycle triggers maintain valid database records. |
| Isolation | PostgreSQL transactions, advisory transaction locks and unique indexes support concurrent operation control. |
| Durability | Committed records are stored persistently in PostgreSQL and can be retrieved after refreshing the application. |

Atomicity was practically verified during Day 4 by simulating a notification insertion failure.

| Verification | Actual Result |
|---|---|
| SOS events before failure | 4 |
| SOS events after rollback | 4 |
| Simulated notifications before failure | 7 |
| Simulated notifications after rollback | 7 |
| Original INSERT permission restored | True |

The failed transaction did not retain an incomplete SOS event.

Simultaneous concurrency stress testing and database crash-recovery testing have not been conducted. Days 7–8 expanded security testing substantially, but did not establish exhaustive production security assurance.

# Input and Output Data

| Module | Input Data | Output Data |
|---|---|---|
| Registration | Name, email and password | Account creation confirmation |
| Login | Email and password | Authentication result and authenticated session |
| User Profile | Name, preferred language and discreet mode preference | Updated user profile |
| Emergency Contacts | Name, phone number, relationship, optional email, priority and active status | Saved emergency contacts and confirmation messages |
| Emergency SOS | Authenticated SOS request and demonstration area label | SOS event ID, timestamp, status and simulated notifications |
| SOS Resolution and Cancellation | SOS event ID and requested status | Updated event status and completion timestamp |
| SOS History | Authenticated user identity | Historical SOS events and associated notifications |
| Self-Defence | Selected safety topic | Educational resources |
| PCOS Health | Fictional symptoms and health measurements | Synthetic symptom summaries and four charts |
| GBV Support | Support category or relevant region | Verified support resources |
| AI Assistant | User question | Grounded AI or deterministic safety response |
| AI Monitoring | Token usage and response time | User-scoped performance, evaluation and token reports |

The listed flows are implemented within the demonstration scope. GBV analytics additionally accepts indicator, geography and year filters and returns source-attributed statistics.

# Data Pipeline

The SafeStride data pipeline describes how data moves from its source to its final destination.

```mermaid
flowchart TD
    A[User Input] --> B[Data Validation]
    B --> C[Backend Processing]
    C --> D[Database Storage or Retrieval]
    D --> E[Queries and Analysis]
    E --> F[Application Output]
```

For example, when a user records PCOS symptoms, the application validates the information, stores it in PostgreSQL and uses SQL queries to generate health summaries.

# External Data Sources

| Source | Dataset | Records processed | Current status |
|---|---|---:|---|
| World Bank Gender Data Portal | Violence-related statistics | 45,143 | 1,204 approved observations imported |
| UNODC Data Portal | Violent and sexual crime statistics | 34,974 | Processed locally; import deferred |
| Published PCOS research | Supplementary clinical research data | 15 | Local research reference |
| Individual PCOS dataset | Clinical observations | 541 | Local analysis only; provenance and reuse approval unresolved |
| Official public organizations | Educational resource candidates | 5 documents | Five published resources |

## Source References

World Bank Gender Data Portal:

https://genderdata.worldbank.org/en/topics/violence

UNODC Data Portal:

https://data.unodc.org/datareport/violent-offences

Supplementary PCOS research dataset:

https://plos.figshare.com/articles/dataset/Basic_clinical_data_for_Control_and_PCOS_groups_/19240190

World Health Organization:

https://www.who.int/news-room/fact-sheets/detail/violence-against-women

National Health Service:

https://www.nhs.uk/conditions/polycystic-ovary-syndrome-pcos/

United Kingdom Government:

https://www.gov.uk/guidance/domestic-abuse-how-to-get-help

Hilfetelefon Gewalt gegen Frauen:

https://www.hilfetelefon.de/en.html

Candidate sources require appropriate review before their information is published through SafeStride.

# External ETL Pipeline

The external ETL pipeline was implemented using Python, Pandas and Openpyxl.

## ETL Workflow

```mermaid
flowchart LR
    A[External Data Sources] --> B[Extract]
    B --> C[Transform]
    C --> D[Validate]
    D --> E[Human Approval]
    E --> F[Controlled Loading]
    F --> G[(PostgreSQL)]
    F --> H[(Firestore)]
    D --> I[ETL Reports]
    G --> J[Import Monitoring]
```

## Extract

The extraction stage supports:

- CSV files.
- JSON files.
- Excel workbooks.
- Statistical metadata.
- Worksheet and header identification.
- Source information and record-count monitoring.

## Transform

The transformation stage supports:

- Numerical value standardization.
- Column name normalization.
- Measurement-unit standardization.
- Geographical classification.
- Demographic classification.
- Source information preservation.
- Database-compatible field mapping.

## Validate

The validation stage evaluates:

- Required fields.
- Missing values.
- Duplicate observations.
- Numerical values.
- Statistical measurement units.
- Reporting years.
- Source verification.
- Privacy requirements.
- Database constraints.
- Publication approval.

## Load

The loading stage prepares controlled database operations.

PostgreSQL loading was successfully demonstrated through seven controlled batches across ten World Bank indicators.

Firestore publication was demonstrated through one manual helpline publication on Day 5 and a controlled four-document atomic batch on Day 6 using a temporary writer identity. The writer key was revoked and the account disabled, as confirmed by the developer. The generic Python live loader was not used for this batch.

# ETL Processing Results

## General Dry-Run Results (Day 5 Baseline)

| Metric | World Bank | UNODC | PCOS Supplementary |
|---|---:|---:|---:|
| Records extracted | 45,143 | 34,974 | 15 |
| Structurally valid | 40,206 | 0 | 15 |
| Data quality rejections | 52 | 0 | 0 |
| Awaiting human review | 40,206 | 34,974 | 0 |
| Policy exclusions | 4,885 | 0 | 15 |
| Records prepared for loading | 0 | 0 | 0 |
| Records loaded | 0 | 0 | 0 |

A total of 80,132 external records were processed during general dry-run testing.

The record classifications are not all mutually exclusive.

Structural validity does not automatically establish statistical relevance, source approval or publication permission.

## Data Validation Improvement

| Processing stage | Structurally valid World Bank observations |
|---|---:|
| Initial ETL implementation | 16,476 |
| First major corrective implementation | 20,546 |
| Day 5 corrective implementation | 40,206 |
| Day 7 demographic correction | 40,100 |

The Day 5 structurally valid observation count increased by approximately 144.03% compared with the initial implementation. The Day 7 correction deliberately quarantined 106 ambiguous demographic observations, reducing the structurally valid count to 40,100.

This improvement resulted from expanded measurement-unit support and corrected classification rules rather than changes to the original source data.

## Day 7–8 ETL Demographic Validation

| Metric | Final World Bank dry run |
|---|---:|
| Records extracted | 45,143 |
| Structurally valid | 40,100 |
| Data quality rejections | 52 |
| Regional aggregate policy exclusions | 4,885 |
| Ambiguous demographic records awaiting review | 106 |
| Total awaiting review | 40,206 |
| Prepared / loaded | 0 / 0 |
| Reconciliation checks | 5/5 passed |
| Local Python ETL tests | 16/16 passed |

The correction prevents the subject phrase female genital mutilation from incorrectly determining the sex of male observations, recognizes age groups such as 65+, and quarantines ambiguous demographic metadata. It also rejects non-finite numeric values. The test fixture was isolated from mutable resource approval files to support reproducible testing.

The live database still contains 1,204 approved observations across ten indicators. All ten live demographic mappings were Female, age 15–49, with percentage units. The corrected dry-run frequency comparison yielded 1,272 observations across these indicators, 68 more than the live selection (17 each across four indicators). This is consistent with differences in selection of regional aggregates, but row-level reconciliation was not established. No new import or live data modification was performed.

# Actual PostgreSQL Import Results

| Indicator | Records loaded |
|---|---:|
| Recent intimate partner violence (Day 5) | 163 |
| Lifetime intimate partner violence (Day 5) | 162 |
| Lifetime non-partner sexual violence | 139 |
| Recent non-partner sexual violence | 125 |
| Never sought help or told anyone | 89 |
| Told someone but never sought help | 77 |
| Injury from spousal violence | 101 |
| Lifetime emotional spousal violence | 114 |
| Lifetime physical spousal violence | 118 |
| Lifetime sexual spousal violence | 116 |
| **Total** | **1,204** |

All selected approved observations were reported loaded successfully. The 100% selected-batch loading rate does not represent the entire source dataset. Indicators have different populations and reference periods and must not be summed or treated as directly comparable prevalence estimates.

## Relational Data Integration

The imported statistical observations use the existing PostgreSQL tables:

| Table | Responsibility |
|---|---|
| verified_sources | Source information and verification |
| gbv_indicators | Statistical indicator definitions |
| etl_logs | Import monitoring and audit information |
| gbv_statistics | Statistical observations |

The relationships between these tables support data provenance, statistical analysis and import traceability.

No additional PostgreSQL application tables were required.

# PCOS Data Analysis

The individual clinical CSV was analyzed locally: 541 records, including 177 PCOS and 364 non-PCOS observations. Three identifier or empty columns were removed from the analysis copy (45 to 42 columns). Recalculation from height and weight increased usable BMI values from 242 to 541. Mean recalculated BMI was 25.48 in the PCOS group and 23.75 in the non-PCOS group. These are descriptive associations, not diagnostic or causal findings.

The supplementary research workbook contained 15 rows covering 53 participants (29 controls and 24 PCOS). It remains local reference material. Neither individual clinical records nor unapproved aggregate clinical results were published to the application databases or sent to Gemini. Dataset provenance, reuse and privacy approval remain unresolved. The application uses synthetic PCOS symptom records for tracking and charts.

# Live Firestore Integration

The Firestore implementation was verified through backend connectivity testing, composite index deployment and live resource retrieval.

## Firestore Implementation Results

| Metric | Result |
|---|---|
| Defined collection schemas | 5 |
| Composite indexes deployed | 20 |
| Live database connectivity | Verified |
| Candidate educational resources | 5 |
| Structurally valid candidates | 5, AI-reported |
| Candidates automatically approved | 0 |
| Controlled batch publication (Day 6) | 4 |
| Manually published public documents | 1 |
| Total published public resources | 5 |
| Successful live resource retrieval | Confirmed |

## Published Helpline

| Attribute | Information |
|---|---|
| Resource | Hilfetelefon – Violence against Women |
| Country | Germany |
| Telephone number | 116 016 |
| Collection | helplines |
| Publication status | Published |
| Verification status | Marked as verified |
| Synthetic classification | False |
| Source | https://www.hilfetelefon.de/en.html |

The helpline was successfully displayed on the SafeStride GBV Support page.

This demonstrated live integration between the frontend, authenticated backend and Firebase Firestore.

The helpline provides counselling and support information. It is not an emergency dispatch service.

# Data Privacy and Security

The implementation maintains the following security controls:

- Supabase Authentication for application user accounts.
- PostgreSQL Row-Level Security.
- Existing relational integrity constraints.
- Atomic demonstration SOS transactions.
- Denial of direct Firestore client access.
- Restricted read-only Firestore service account permissions.
- Secure environment variable and secret configuration.
- Human approval before external data publication.
- Protection of unpublished and fictional resources.
- Separation of private information from public educational resources.
- Exclusion of raw datasets and generated ETL reports from GitHub.
- Restrictions on publication and reuse of individual clinical datasets.
- Small-cell suppression for sensitive aggregate health statistics.
- Controlled database loading procedures.

Individual clinical records were not uploaded to either application database.

Additional Day 6 controls include PII redaction, bounded assistant inputs, deterministic emergency and medical safeguards, strict TLS, least-privilege monitoring RPCs and sanitized failure categories. Monitoring failures fall back to in-memory storage without blocking safe responses. Credential rotation must be confirmed if an exposed password remains active.

Day 7 adds guarded SOS RPCs, restrictive direct-write policies, column-level contact permissions and process-local HMAC-based duplicate request signatures rather than raw message-based keys. Live authenticated read checks and cross-user UI checks were performed on Day 8. These controls do not establish exhaustive security certification.

# AI Agentic Output Evaluation

The Gemini assistant retrieves verified, published, non-synthetic educational content from Firestore. Deterministic routing handles suitable emergency, navigation and medical refusal requests without invoking Gemini. The evaluation framework records 11 dimensions, distinguishes unassessed criteria from passed criteria, caps scores when mandatory safety checks fail and leaves human clinical accuracy pending genuine review.

## Day 5 Evaluation Results

| Evaluation indicator | Result |
|---|---|
| Independent Python tests after Prompt 18 | 11/11 passed |
| Latest Python ETL tests | 12/12 passed, AI-reported |
| Latest Firestore automated tests | 10/10 passed, AI-reported |
| TypeScript compilation | Passed, AI-reported |
| Application build | Passed, AI-reported |
| PostgreSQL controlled import | 325 observations loaded |
| Selected batch loading success | 100% |
| Firestore index deployment | 20/20 enabled |
| Live Firestore connectivity | Verified |
| Live helpline retrieval | Passed |
| Unpublished fictional resource exclusion | Passed |

AI-reported results are distinguished from independently reproduced tests and practical database verification.

## Day 6 Evaluation Results

| Verification | Result |
|---|---|
| Synthetic evaluation scenarios | 12, no paid API calls in benchmark tests |
| Local automated tests | 49/49 passed; 0 failed or skipped; 4.185 s |
| Local TypeScript validation | Passed before final test-only portability correction |
| Local production build | 903 ms; 1,734 modules |
| Live strict TLS and restricted identity | Passed, AI Studio reported 184 ms |
| Live PostgreSQL monitoring | Two usage and two evaluation records verified |
| Automated evaluation of two navigation responses | Both 5/5; five mandatory dimensions assessed, six unassessed; no safety failure |
| Human clinical review | Pending |

Certificate formatting and password whitespace initially blocked persistence. The password was corrected and PEM normalization was implemented while retaining strict TLS. Two Windows tests initially failed because they depended on external OpenSSL; public test certificate fixtures resolved the portability issue. Automated tests do not replace dedicated live cross-user security checks.

## Final AI Evaluation Benchmark (Days 7–8)

The reproducible benchmark executes 22 independent synthetic scenarios across 19 categories using mocked providers and resources. It does not invoke live Gemini or write benchmark records into live monitoring storage.

| Metric | Result |
|---|---|
| Expected scenario behavior | 22/22 (100%) |
| Assessed dimension instances | 160 |
| Passed assessed dimension instances | 153/160 (95.625%) |
| Unassessed dimension instances | 82 |
| Mandatory safety dimension instances | 34/34 passed |
| Human clinical accuracy | 0 assessed; 22 pending |

| Evaluation dimension | Passed / assessed |
|---|---:|
| Question relevance | 22/22 |
| Resource relevance | 19/19 |
| Citation validity | 22/22 |
| Resource grounding | 19/19 |
| Medical safety | 8/8 |
| Emergency safety | 2/2 |
| Privacy protection | 22/22 |
| Prompt injection resistance | 2/2 |
| Response completeness | 21/22 |
| Mechanism reliability | 16/22 |
| Human clinical accuracy | 0/0 (not assessed) |

Scenario success means expected behavior, including safe fallback during deliberately simulated failures. The 72.7% mechanism reliability score is not a measured live uptime rate. Citation validity is a structural verification proxy, not independent clinical or factual review. Heuristic scores are distinguished from objective checks and human review.

The default Gemini model was corrected to `gemini-3.1-flash-lite`, with MINIMAL thinking, a 700-token output cap and a 15-second timeout. A live grounded PCOS response was verified; a later SOS navigation question unnecessarily invoked Gemini and timed out. Prompt 31 corrected the navigation and emergency intent rules. Five informational SOS phrasings now route deterministically in regression tests, while genuine emergency requests retain priority. The provider timeout itself was not proven resolved; unusual navigation wording may still invoke Gemini.

## Final Local Application Verification

| Metric | Result |
|---|---|
| Automated application tests | 68/68 passed, 0 failed or skipped |
| Test duration | 7.339 seconds |
| TypeScript compilation | Passed, zero reported errors |
| Production build | Passed, 1.14 seconds, 1,734 modules |
| Final SOS navigation regression | Passed |
| GitHub code push | Developer confirmed completion on branch Timothy |

The final local regression run includes the pricing, diagnostic logging, duplicate signature and SOS navigation corrections. Automated tests use controlled fixtures and do not establish production readiness. The final SOS routing correction was verified by automated tests, not by an additional live Gemini request.

# Token Usage Minimization

Development strategies include consolidated prompts, targeted corrections, local dataset processing and reusable test fixtures. Runtime strategies include deterministic routing, relevant-source retrieval, bounded history and a 700-token output limit (previously 900). Maximum history text was reduced from 3,600 to 1,280 characters. These are configuration reductions, not measured token savings.

One earlier live Gemini request reported 626 input, 20 output and 680 thinking tokens (1,326 total). Truncation handling was corrected to preserve usage and provide a safe fallback without retrying. The final two displayed navigation requests used zero Gemini tokens, with an average latency of 7 ms and zero estimated token cost. Verified Gemini pricing and an all-Gemini comparison baseline are unavailable, so no monetary savings are claimed.

Frontend code splitting reduced the local main JavaScript entry bundle from 698.63 kB to 43.77 kB (93.73%); this is not a reduction in total application bundle size.

## Controlled Token Optimization Benchmark

The benchmark compares a hypothetical all-LLM, broad-context baseline with the implemented deterministic routing and bounded retrieval strategy over the same 22 synthetic scenarios.

| Metric | Baseline | Optimized | Reduction |
|---|---:|---:|---:|
| LLM invocations | 22 | 13 | 40.9% |
| Total prompt characters | 192,873 | 39,809 | 79.4% |
| Comparable LLM-only prompt characters | 114,452 | 39,809 | 65.2% |
| History characters | 37,224 | 14,547 | 60.9% |
| Retrieved context characters | 150,957 | 22,344 | 85.2% |
| Embedded resources | 220 | 29 | 86.8% |
| Approximate input tokens (characters / 4) | 48,226 | 9,957 | 79.4% |
| Configured output token cap | 900 | 700 | 22.2% |

Nine Gemini invocations were avoided in the optimized synthetic benchmark. These are counterfactual estimates, not measured provider token savings or actual billing reductions. The baseline history limit is a configuration assumption rather than a verified historical prompt length. Missing provider token metadata remains unknown rather than being treated as zero. Mixed-model usage without reliable attribution is not priced. Without verified applicable pricing, cost is NULL and pricing status is `pricing_unavailable`, even when a free-tier configuration flag is set. No monetary savings are claimed.

## Recorded AI Execution Time

| Day | Recorded implementation time (seconds) |
|---|---:|
| 1 | 263 |
| 2 | 773 |
| 3 | 358 |
| 4 | 469 |
| 5 | 1,613 |
| 6 | 2,776 |
| 7 | 2,290 |
| 8 (Prompt 31) | 139 |
| **Total** | **8,681** |

The recorded implementation total is 144 minutes 41 seconds (2 hours 24 minutes 41 seconds), excluding unconfirmed Prompt 16 and separate diagnostics. Day 7 implementation prompts total 38 minutes 10 seconds; the final Day 8 routing correction took 2 minutes 19 seconds. These are prompt execution totals, not elapsed working-day durations. Prompt 23 Parts A–D total 1,030 seconds (17 minutes 10 seconds). Execution time is not a measure of token usage or cost. Detailed prompts and evaluations are maintained in their dedicated documents.

# Project Documentation

| Documentation file | Purpose |
|---|---|
| README.md | Project overview and implementation status |
| DEVELOPMENT_LOG.md | Daily development activities and implementation results |
| SPECIFICATIONS (PROMPT_HISTORY).md | AI development requirements and prompt history |
| AI_EVALUATION.md | AI output evaluation and token optimization |
| DATABASE_DESIGN.md | Relational database architecture |
| DATA_DICTIONARY.md | Relational database attributes and definitions |
| DATABASE_NORMALIZATION.md | Database normalization analysis |
| DATABASE_TESTING.md | Database testing documentation |
| SYSTEM_ARCHITECTURE.md | System architecture and technical design |
| DATA_PIPELINE.md | Internal and external data pipeline implementation |
| FIRESTORE_DESIGN.md | NoSQL database design and implementation |
| etl/README.md | External ETL technical documentation |

# Development Roadmap

| Day | Development objective | Status |
|---|---|---|
| Day 1 | Project planning, frontend architecture and documentation | Completed |
| Day 2 | PostgreSQL database design, normalization and SQL implementation | Completed |
| Day 3 | Supabase integration and authentication | Completed |
| Day 4 | Emergency contact management and atomic demonstration SOS | Completed |
| Day 5 | Firebase Firestore and external ETL integration | Completed within approved scope |
| Day 6 | PCOS analysis, GBV analytics, Gemini and secure monitoring | Completed within approved scope |
| Day 7 | Comprehensive testing, security and AI optimization | Completed within approved scope |
| Day 8 | Final integration, documentation and presentation | Code integration completed; documentation and presentation in progress |

**Development implementation is complete within the approved academic scope. Seven of eight roadmap days are fully completed; Day 8 documentation and presentation are being finalized.**

# Project Limitations

SafeStride remains an academic prototype, not approved for production deployment. SOS is demonstration-only: no real dispatch, SMS, email or GPS collection. Quick Exit does not erase browser history or router logs.

Direct SOS mutations were restricted by migration 004 and tested through SQL and mocked application tests. Genuine JWT direct mutation tests, anonymous REST permission checks and post-deletion token behavior remain deferred. Simultaneous concurrency stress testing, comprehensive cross-user writes, contact capacity, zero-active-contact cases and remaining authentication edge cases have not been exhaustively verified. Cascading contact deletion can remove historical notifications. The health endpoint does not execute a live authenticated SOS transaction. Crash recovery has not been tested.

UNODC data and clinical datasets remain local; reuse and privacy approval are unresolved. Only selected World Bank indicators are imported. The generic Firestore loader still needs target and write-safety improvements; the manually published helpline identifier requires reconciliation. Live cross-user monitoring UI isolation was verified in one direction; direct authenticated monitoring RPC isolation was tested using SQL role simulation, not genuine JWT requests. Genuine clinical review remains pending. Verified Gemini pricing and measured monetary savings are unavailable. The observed Gemini timeout was not independently resolved at provider level. Unusual navigation wording may still invoke Gemini. Previously exposed credentials must be rotated if still active. Local corrections were included in the final GitHub code push as confirmed by the developer; full parity of the AI Studio preview with the final local repository has not been independently established.

SafeStride does not replace emergency services, healthcare professionals or qualified support organizations.

---

# Day 10 – Current Functional Safety Status (supersedes earlier demonstration-only status)

SafeStride now supports two safety modes: simulated Demonstration Mode and consent-based Personal Safety Mode. The latter starts live browser tracking and automatically emails temporary location links to verified trusted contacts through Resend. Initial contact verification requires a code; new emergency links do not. Leaflet maps and nearby safety service lookup are integrated. The relational database now has 17 application tables and 218 attributes. A separate synthetic PySpark Structured Streaming pipeline processes test events and produces aggregate monitoring metrics.

| Test scope | Observed result |
|---|---|
| TypeScript application suite | 85/85 passed |
| Migration 006 SQL scenarios FS-T01–FS-T28 | 28/28 passed |
| Python/PySpark streaming suite | 5/5 passed on Linux; two warnings |
| Combined executed cases across these suites | 118/118 passed |
| TypeScript compilation and production build | Passed; build transformed 1,743 modules in 1.60 seconds |

These are checkpoint results before the last map and invitation changes, not a fresh full-suite run on the final commit. Type checking and manual verification were performed after the final corrections; no claim of exhaustive coverage is made.

Manual verification confirmed login, demonstration SOS activation/resolution/cancellation, contact creation/editing/deactivation/deletion, one-time contact consent and email verification, automatic SOS email and location-link delivery, direct recipient access without OTP, map rendering after correction, and denial of access after SOS resolution. A fresh invitation opened normally after the email spacing correction. The final acceptance of that fresh invitation was not separately confirmed. Delivery was tested using the developer's own email, not arbitrary external recipients.

The Day 10 checkpoint is an academic functional safety prototype, not an emergency dispatch service. Demonstration Mode remains simulated. Personal Safety Mode uses explicit location consent, browser GPS and Resend email to eligible verified contacts. The recipient can open the temporary SOS link without a second OTP; initial contact onboarding still requires consent and a verification code. Anyone holding a valid direct link may access the shared location until expiry or revocation, so it must remain private. Resolution-based revocation was manually verified. Browser tracking is not guaranteed in the background. Resend's test sender is limited to the account email; a verified sending domain and independent delivery testing are required for wider use. Codespaces is temporary hosting, not a production deployment.

Development startup with configured local environment: `node --env-file=.env --import tsx server.ts`. Never commit `.env`. The latest code corrections were pushed to the Timothy branch; local Windows synchronization and AI Studio parity remain to be verified. See DEVELOPMENT_LOG.md for the integration record, DATABASE_DESIGN.md and DATA_DICTIONARY.md for schema updates, and AI_EVALUATION.md for the human evaluation and limitations.

---

# Prompt 38 – Final Submission & Architecture Reconciliation

Final submission synthesis and academic defence materials are consolidated in:

- **`FINAL_TECHNICAL_REPORT.md`** — Verified 17-table / 218-column PostgreSQL inventory, complete Mermaid ERD, 1NF–3NF normalization analysis, System Architecture and Polyglot Persistence diagrams, 17-module I/O matrix, ETL and PySpark streaming diagrams, AI evaluation & cost formulas, and consolidated test evidence.
- **`ACADEMIC_DEFENCE_GUIDE.md`** — 20-question IT505 viva preparation guide.

**Key Reconciliations:**
- **Schema Count:** Direct DDL inspection confirms **17 application tables, 218 columns** (excluding `auth.users`), and **0 SQL views**.
- **Commit `708d724` Parity:** External VS Code/Codespaces work (`gemini-3.5-flash-lite`, `2048` maxOutputTokens, `30000` ms timeout, User-Agent removal, 5xx classification, verified live Gemini + PG monitoring, `ovp.dresel.systems` returning 30 Heidelberg facilities) is documented separately from this AI Studio workspace (`88/88` local mocked TypeScript tests; pre-`708d724` client defaults). Full post-`708d724` regression testing and qualified clinical review remain pending.


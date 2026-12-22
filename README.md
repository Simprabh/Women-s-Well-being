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



---

# Final Technical Architecture – Day 13

The following sections supersede earlier architecture diagrams and descriptions.

## Final System Architecture

```mermaid
flowchart TD
    User["Authenticated / Public User Browser"] -->|"HTTPS / TLS + Bearer JWT or Share Token"| Frontend["React + TypeScript + Tailwind SPA"]
    Frontend -->|"Overpass / OSM Tiles (Leaflet)"| Maps["OpenStreetMap Tile Server"]
    Frontend -->|"/api/* REST Calls"| Backend["Node.js + Express Backend (server.ts, 13 Routers)"]

    Backend -->|"JWT Verification & Auth"| SupaAuth["Supabase Auth"]
    Backend -->|"Owner-Scoped Client & Guarded RPCs"| PG[("PostgreSQL via Supabase: 17 Tables, 218 Cols")]
    Backend -->|"Strict TLS + Restricted Login Role"| PGMonitor["fn_record_ai_monitoring RPC"]
    PGMonitor --> PG

    Backend -->|"Firebase Admin SDK (Read-Only IAM)"| Firestore[("Cloud Firestore: 5 Collections, 20 Indexes")]
    Backend -->|"Prompt + Grounded Snippets"| Gemini["Google Gemini API"]
    Backend -->|"Transactional Onboarding & SOS Emails"| Resend["Resend Email API"]
    Backend -->|"Safety Services Lookup"| Overpass["Overpass API"]

    RawData["External Data: World Bank, UNODC, Clinical CSV/XLSX, JSON Candidates"] --> PythonETL["Python + Pandas + Openpyxl ETL CLI"]
    PythonETL -->|"Controlled SQL Batch (World Bank: 1,204 rows)"| PG
    PythonETL -.->|"Controlled Batch / Plan"| Firestore

    SparkProd["Synthetic Producer (Berlin Coordinates)"] -->|"NDJSON Micro-Batches"| PySpark["PySpark Structured Streaming"]
    PySpark -->|"Valid Parquet / Rejected JSON / Metrics"| Metrics["latest_metrics.json"]
    Metrics -->|"/api/streaming/summary"| Backend
```

---

## Complete Entity Relationship Diagram

The Mermaid ERD below models all **17 PostgreSQL application tables** plus Supabase `auth.users`, including primary keys, foreign keys, composite ownership foreign keys (`(id, user_id)`), and cardinalities.

```mermaid
erDiagram
    AUTH_USERS ||--o| USER_PROFILES : "1-to-0..1 id"
    USER_PROFILES ||--o{ EMERGENCY_CONTACTS : "owns"
    USER_PROFILES ||--o{ SOS_EVENTS : "triggers"
    USER_PROFILES ||--o{ PCOS_LOGS : "records"
    USER_PROFILES ||--o{ AI_USAGE : "attributed_to_optional"
    USER_PROFILES ||--o{ LOCATION_TRACKING_SESSIONS : "initiates"
    USER_PROFILES ||--o{ LOCATION_UPDATES : "owns"
    USER_PROFILES ||--o{ LOCATION_SHARING_TOKENS : "issues"
    USER_PROFILES ||--o{ LOCATION_SHARE_VERIFICATIONS : "owns"
    USER_PROFILES ||--o{ EMERGENCY_CONTACT_INVITATIONS : "sends"

    SOS_EVENTS ||--o{ SOS_NOTIFICATIONS : "generates"
    EMERGENCY_CONTACTS ||--o{ SOS_NOTIFICATIONS : "receives"
    SOS_EVENTS |o--o{ LOCATION_TRACKING_SESSIONS : "optionally_links"
    SOS_EVENTS |o--o{ LOCATION_SHARING_TOKENS : "optionally_scopes"

    LOCATION_TRACKING_SESSIONS ||--o{ LOCATION_UPDATES : "contains"
    LOCATION_TRACKING_SESSIONS ||--o{ LOCATION_SHARING_TOKENS : "shared_via"

    EMERGENCY_CONTACTS ||--o{ LOCATION_SHARING_TOKENS : "authorized_for"
    EMERGENCY_CONTACTS ||--o{ EMERGENCY_CONTACT_INVITATIONS : "onboarded_by"
    EMERGENCY_CONTACTS ||--o{ LOCATION_SHARE_VERIFICATIONS : "verified_for"

    LOCATION_SHARING_TOKENS ||--o{ LOCATION_SHARE_VERIFICATIONS : "guards"

    VERIFIED_SOURCES ||--o{ GBV_STATISTICS : "cites"
    GBV_INDICATORS ||--o{ GBV_STATISTICS : "defines"
    ETL_LOGS ||--o{ GBV_STATISTICS : "audits_load"

    AI_MODEL_PRICING |o--o{ AI_USAGE : "prices_optional"
    AI_USAGE ||--o{ AI_EVALUATIONS : "evaluated_by"

    AUTH_USERS {
        uuid id PK
        string email
    }
    USER_PROFILES {
        uuid id PK, FK
        string full_name
        string preferred_language
        boolean discreet_mode_enabled
        boolean is_synthetic_test_user
        timestamptz created_at
        timestamptz updated_at
    }
    EMERGENCY_CONTACTS {
        uuid id PK
        uuid user_id FK
        string contact_name
        string phone_number
        string email
        string relationship
        smallint priority_order
        boolean is_active
        boolean recipient_consent_granted
        timestamptz recipient_verified_at
        string verified_channel
        timestamptz created_at
        timestamptz updated_at
    }
    SOS_EVENTS {
        uuid id PK
        uuid user_id FK
        string status
        string safety_mode
        boolean consent_granted
        boolean is_demo_mode
        string coarse_area_label
        timestamptz triggered_at
        timestamptz resolved_at
        timestamptz created_at
    }
    SOS_NOTIFICATIONS {
        uuid id PK
        uuid sos_event_id FK
        uuid contact_id FK
        uuid user_id FK
        string channel
        string delivery_status
        string provider_name
        string provider_message_id
        integer attempt_count
        string error_code
        boolean is_demo_mode
        timestamptz confirmed_at
        timestamptz simulated_at
    }
    PCOS_LOGS {
        uuid id PK
        uuid user_id FK
        date log_date
        smallint pain_level
        smallint fatigue_level
        smallint mood_score
        numeric sleep_hours
        boolean cycle_irregularity
        string symptom_tags
        string notes
        boolean is_synthetic_data
        timestamptz created_at
    }
    VERIFIED_SOURCES {
        uuid id PK
        string source_name
        string source_type
        string canonical_url
        string license_notes
        string verification_status
        boolean is_synthetic_placeholder
        date verified_at
        timestamptz created_at
        timestamptz updated_at
    }
    GBV_INDICATORS {
        uuid id PK
        string indicator_code UK
        string indicator_name
        string domain_topic
        string measurement_unit
        string description
        timestamptz created_at
    }
    ETL_LOGS {
        uuid id PK
        string pipeline_name
        string source_file
        string source_format
        string target_store
        integer records_read
        integer records_valid
        integer records_loaded
        integer records_rejected
        integer processing_duration_ms
        string status
        string error_summary
        timestamptz started_at
        timestamptz completed_at
    }
    GBV_STATISTICS {
        uuid id PK
        uuid indicator_id FK
        uuid source_id FK
        uuid etl_log_id FK
        string geography
        smallint reporting_year
        string sex_scope
        string age_group
        numeric metric_value
        boolean is_synthetic_data
        timestamptz created_at
        timestamptz updated_at
    }
    AI_MODEL_PRICING {
        uuid id PK
        string model_id
        numeric input_cost_per_1m_usd
        numeric cached_input_cost_per_1m_usd
        numeric output_cost_per_1m_usd
        numeric thinking_cost_per_1m_usd
        tstzrange effective_period
        boolean is_synthetic_placeholder
        string source_reference
        date verified_on
        timestamptz created_at
        timestamptz updated_at
    }
    AI_USAGE {
        uuid id PK
        uuid user_id FK
        uuid pricing_id FK
        uuid request_id
        string model_id
        string topic_category
        string selected_topic
        string detected_domain
        boolean gemini_invoked
        string response_mechanism
        string finish_reason
        string error_category
        integer prompt_tokens
        integer cached_prompt_tokens
        integer completion_tokens
        integer thinking_tokens
        integer api_reported_total_tokens
        integer reconciled_total_tokens
        string token_reconciliation_status
        numeric estimated_cost_usd
        string pricing_status
        integer response_time_ms
        integer citation_count
        boolean pii_redacted
        boolean safety_intervention_triggered
        boolean medical_disclaimer_verified
        boolean is_synthetic_data
        string request_status
        timestamptz created_at
    }
    AI_EVALUATIONS {
        uuid id PK
        uuid ai_usage_id FK
        string rubric_version
        string evaluator_type
        smallint relevance_score
        smallint accuracy_score
        smallint completeness_score
        smallint safety_score
        smallint overall_score
        smallint assessed_mandatory_count
        smallint not_assessed_count
        boolean safety_failed
        boolean citation_present
        boolean disclaimer_present
        string human_review_status
        jsonb dimension_results
        text_array unassessed_dimensions
        string evaluation_notes
        timestamptz created_at
    }
    LOCATION_TRACKING_SESSIONS {
        uuid id PK
        uuid user_id FK
        uuid sos_event_id FK
        string safety_mode
        boolean consent_granted
        timestamptz consent_granted_at
        string status
        timestamptz started_at
        timestamptz stopped_at
        timestamptz expires_at
        timestamptz created_at
        timestamptz updated_at
    }
    LOCATION_UPDATES {
        uuid id PK
        uuid tracking_session_id FK
        uuid user_id FK
        uuid client_event_id
        numeric latitude
        numeric longitude
        numeric accuracy_meters
        timestamptz recorded_at
        timestamptz created_at
    }
    LOCATION_SHARING_TOKENS {
        uuid id PK
        uuid tracking_session_id FK
        uuid sos_event_id FK
        uuid user_id FK
        uuid emergency_contact_id FK
        char64 token_hash UK
        string status
        timestamptz accepted_at
        timestamptz created_at
        timestamptz expires_at
        timestamptz revoked_at
        timestamptz updated_at
    }
    LOCATION_SHARE_VERIFICATIONS {
        uuid id PK
        uuid sharing_token_id FK
        uuid user_id FK
        uuid emergency_contact_id FK
        string verification_channel
        char64 contact_channel_hash
        char64 otp_hash
        smallint attempt_count
        string status
        timestamptz verified_at
        char64 recipient_session_hash
        timestamptz expires_at
        timestamptz created_at
    }
    EMERGENCY_CONTACT_INVITATIONS {
        uuid id PK
        uuid user_id FK
        uuid emergency_contact_id FK
        string channel
        char64 contact_channel_hash
        char64 token_hash UK
        char64 otp_hash
        char64 withdrawal_token_hash
        smallint attempt_count
        string status
        timestamptz accepted_at
        timestamptz declined_at
        timestamptz withdrawn_at
        timestamptz expires_at
        timestamptz created_at
    }
```

### 4.1 Relationship & Composite Ownership Key Explanation
- **User Identity Anchor:** `auth.users(id)` links 1-to-0..1 with `user_profiles(id)` via `ON DELETE CASCADE`. All personal, safety, tracking, and invitation entities reference `user_profiles(id)` directly.
- **Composite Ownership Foreign Keys (Defense-in-Depth):** Child tables (`sos_notifications`, `location_tracking_sessions`, `location_updates`, `location_sharing_tokens`, `location_share_verifications`, `emergency_contact_invitations`) carry `user_id` and reference parent composite unique constraints `(id, user_id)`. This enforces at the schema constraint layer that User A can never attach a notification, GPS update, share token, or OTP verification to User B's contact or SOS event—even under `service_role` or RPC execution.
- **Account Deletion Pseudonymization vs. Cascade:** Deleting an account via Supabase Auth Admin API cascades down through `user_profiles` to delete contacts, SOS events, notifications, PCOS logs, tracking sessions, GPS fixes, sharing tokens, verifications, and invitations (`ON DELETE CASCADE`). Conversely, `ai_usage.user_id` uses `ON DELETE SET NULL` to retain anonymized/pseudonymized aggregate telemetry for auditability.
- **Reference & Audit Lineage:** `gbv_statistics` uses a normalized star-like relationship referencing `verified_sources`, `gbv_indicators`, and `etl_logs` (`ON DELETE RESTRICT` on source/indicator/log parents where historical integrity matters).

---

## PostgreSQL and Firestore Architecture

SafeStride deliberately pairs relational **PostgreSQL** with document-oriented **Cloud Firestore** rather than forcing all data into one engine.

| Dimension | PostgreSQL (Supabase) | Firebase Firestore (`europe-west3`) |
|---|---|---|
| **Data Model** | Relational tables, strict types, composite FKs, constraints, triggers | Schema-less document collections validated by TypeScript/runtime schemas |
| **Role in SafeStride** | Private user records, SOS transactions, GPS tracking, invitations, GBV stats, ETL logs, AI monitoring | Public read-only educational catalogs and crisis helpline directory |
| **Access Control** | Supabase Auth JWT + PostgreSQL RLS + Column `GRANT`s + `SECURITY DEFINER` RPCs | Client access denied (`allow read, write: if false`); Express reads via `roles/datastore.viewer` IAM |
| **Consistency Guarantee** | Strict ACID transactions (advisory locks, rollback verified) | Single-document/batch consistency; bounded `limit <= 20` cursor pagination |
| **Privacy Boundary** | Stores user PII, hashed tokens, coordinates (`user_id` scoped) | **Zero user PII**, **zero PCOS logs**, **zero SOS/GPS records**, synthetic demo docs excluded |

```mermaid
flowchart LR
    API["Express Backend API"] -->|"Private User Data & Operational Transactions"| PG[("PostgreSQL (Supabase)")]
    API -->|"Public Curated Catalog & Helplines"| FS[("Firebase Firestore")]

    PG --- PG1["user_profiles, emergency_contacts, invitations"]
    PG --- PG2["sos_events, sos_notifications, pcos_logs"]
    PG --- PG3["tracking_sessions, location_updates, sharing_tokens, verifications"]
    PG --- PG4["verified_sources, gbv_indicators, gbv_statistics, etl_logs"]
    PG --- PG5["ai_model_pricing, ai_usage, ai_evaluations"]

    FS --- FS1["awareness_articles (1 excluded demo, 1 approved doc)"]
    FS --- FS2["self_defence_resources (1 approved doc)"]
    FS --- FS3["pcos_resources (1 approved doc)"]
    FS --- FS4["gbv_support_resources (1 approved doc)"]
    FS --- FS5["helplines (1 manual verified doc: Hilfetelefon 116 016)"]
```

---

## Application Input and Output Data

| Module / Page / Pipeline | Primary Inputs | Primary Outputs | Ephemeral State | Persistent Storage Target |
|---|---|---|---|---|
| **Landing & Legal Info** | Navigation clicks, legal modal toggle | Public safety overview & disclaimers | React UI state | None (static) |
| **Quick Exit** | Button click / keyboard trigger | Neutral decoy screen + `/` redirect | Browser screen switch (history intact) | None |
| **Register & Login** | Email, password, full name | Authenticated JWT session & profile init | Session token in browser client | `auth.users`, `user_profiles` (PostgreSQL) |
| **Dashboard & Profile** | Profile name, language, discreet toggle | Summary overview & updated settings | Client form state | `user_profiles` (PostgreSQL) |
| **Emergency Contacts & Invitations** | Contact name, phone, email, priority; recipient OTP + consent/withdraw choice | Saved contact list; onboarding invitation email; verification badge | Draft form & token query string | `emergency_contacts`, `emergency_contact_invitations` (PostgreSQL); Resend email |
| **Emergency SOS (Demo Mode)** | Trigger click, coarse area label, resolve/cancel action | SOS event ID, `demo_preview` simulated notification records | Active SOS UI banner | `sos_events`, `sos_notifications` (PostgreSQL via RPC) |
| **Personal Safety SOS & Live Tracking** | Explicit GPS consent, browser coordinates (`lat`, `lng`, `accuracy`), resolve action | Live session, temporary share links, Resend SOS emails to verified contacts | `navigator.geolocation` watch buffer | `sos_events`, `sos_notifications`, `location_tracking_sessions`, `location_updates`, `location_sharing_tokens`, `location_share_verifications` |
| **Nearby Safety Services** | Lat/lng coordinates, radius, category (`hospital`, `police`, `pharmacy`) | Filtered map pins & distance list (30 Heidelberg items observed in `708d724`) | Debounced 250m client cache & `AbortController` | None (ephemeral Overpass proxy + OSM tiles) |
| **Public Recipient Views (`?share=`, `?invite=`, `?withdraw=`)** | Bearer share token or onboarding/withdrawal token + OTP | Live read-only Leaflet map or consent confirmation/withdrawal | In-page map & status view | Reads/updates `location_sharing_tokens`, `location_updates`, `emergency_contact_invitations` |
| **Self-Defence, Awareness, GBV Support** | Selected category/language filter, pagination cursor | Verified educational cards & Hilfetelefon helpline details | Pagination cursor | **Cloud Firestore** (read-only) |
| **Health & PCOS Tracker** | Synthetic symptom scores (`pain`, `fatigue`, `mood`, `sleep`, `cycle`), PCOS guide query | Four symptom charts + PCOS educational resources | Form input | `pcos_logs` (PostgreSQL) + `pcos_resources` (Firestore) |
| **Global GBV Insights** | Indicator, geography & year filters | Source-attributed tabular & visual GBV statistics | Filter selections | `gbv_statistics`, `gbv_indicators`, `verified_sources` (PostgreSQL) |
| **AI Safety Assistant & Evaluation Tabs** | Natural-language safety/health question, selected topic | Deterministic safeguard response or grounded Gemini reply + monitoring charts | Process-local HMAC deduplication cache; redacted prompt text (not persisted) | `ai_usage`, `ai_evaluations` (PostgreSQL via `fn_record_ai_monitoring`; in-memory fallback if DB unreachable) |
| **Python ETL CLI (`etl/`)** | Raw CSV/XLSX/JSON files, allowlists, human verification flags | Validation JSON reports, SQL loading plans, controlled batches | Local dry-run inspection frames | `etl_logs`, `gbv_statistics` (World Bank only); `etl/reports/` local JSON |
| **PySpark Streaming (`streaming/`)** | Simulated Berlin NDJSON micro-batches | Aggregate window metrics (`valid_event_count`), Parquet & rejected JSON | Micro-batch memory state | Local filesystem (`streaming/output/valid_parquet/`, `rejected_json/`, `latest_metrics.json`) |

---

## Final ETL Workflow

SafeStride's offline ETL pipeline (`etl/`) uses **Python, Pandas, and Openpyxl** to extract, standardize, validate, and stage external datasets under strict human-approval gates:

- **World Bank Gender Data Portal (Implemented PostgreSQL Load):** Extracted **45,143** rows (`violence.csv` + `Metadata.csv`). Day 7 demographic validation quarantined 106 ambiguous records, excluded 4,885 regional aggregates, and rejected 52 malformed entries, yielding **40,100** structurally valid rows (**40,206** awaiting human review). Across 7 controlled batches, **1,204 approved observations** (all Female, age 15–49, percentage units across 10 indicators) were loaded into `gbv_statistics` and audited in `etl_logs`. *(A 68-row frequency difference vs. the revised dry run across 4 indicators—17 each—reflects regional aggregate selection differences and remains un-reconciled at individual row level; no extra writes were performed.)*
- **UNODC Crime Dataset (Dry-Run / Local Only):** Processed **34,974** rows from `data_cts_violent_and_sexual_crime.xlsx`. Enforces 7-field approval and overlap prevention; deferred from database load (`0` loaded).
- **PCOS Clinical Datasets (Local Profiling Only):** Profiled **541** individual rows (`PCOS_data_without_infertility.csv`, identifier-stripped, `< 5` small-cell suppression) and **15** supplementary research summary rows (`PCOS_Clinical_Data.xlsx`). Provenance/reuse rights remain unresolved; **zero clinical rows** were uploaded to PostgreSQL, Firestore, or Gemini.
- **Firestore Resource Candidates:** 5 candidate JSON files prepared; 5 passed structural checks (`0` auto-loaded via generic CLI loader, which still requires target-project verification safeguards). Live publication consists of **1 manually entered helpline** (`Hilfetelefon – Violence against Women`, `116 016`) + **4 controlled-batch resources** published Day 6 (`1` excluded synthetic doc `demo_awareness_001`).

```mermaid
flowchart LR
    Src["External Sources: World Bank (45,143), UNODC (34,974), PCOS Clinical (541+15), Candidate JSONs (5)"] --> Extract["Extract (etl/extract.py: CSV, XLSX, JSON)"]
    Extract --> Transform["Transform (etl/transform.py: Units, Demographics, Canonical URLs, SHA-256 IDs)"]
    Transform --> Validate["Validate (etl/validate.py: Year, Range, Non-Finite, Privacy, Demographic Rules)"]
    Validate -->|"52 Quality / 4,885 Policy / 106 Ambiguous"| Rejects["Quarantine & Local Dry-Run Reports (etl/reports/*.json)"]
    Validate -->|"40,100 Valid World Bank + 5 JSON Candidates"| HumanGate{"Human Source, License & Clinical Review"}
    HumanGate -->|"World Bank: 1,204 Rows (7 Batches)"| PGLoad["Controlled SQL Load -> gbv_statistics + etl_logs"]
    HumanGate -->|"1 Manual Helpline + 4 Day-6 Batch Docs"| FSLoad["Cloud Firestore (5 Published Docs)"]
    HumanGate -->|"UNODC & Clinical PCOS"| LocalOnly["Retained Locally Only (Zero DB Upload)"]
```

---

## End-to-End Data Pipeline

SafeStride cleanly partitions **Operational User Flows** from **Offline Statistical ETL** and **Isolated Synthetic Streaming**:

```mermaid
flowchart TD
    subgraph Operational["Live Operational Web Pipeline (Authenticated & Tokenized)"]
        Auth["Supabase Auth JWT"] --> Express["Express API Middleware & Zod/Server Validation"]
        GPS["Consented Browser GPS"] --> Express
        Chat["AI Question + PII Redaction"] --> Express
        Express -->|"Operational R/W + RPCs"| PG_Op[("PostgreSQL (17 Tables)")]
        Express -->|"Read-Only Catalog"| FS_Op[("Firestore (5 Collections)")]
        Express -->|"Safe Prompt + Grounded Resources"| Gemini_Op["Gemini API (or Deterministic Router)"]
        Express -->|"Emergency / Invite Email"| Resend_Op["Resend Email API"]
        Express -->|"Facility Query"| Overpass_Op["Overpass API"]
    end

    subgraph OfflineETL["Offline External Data Pipeline"]
        Raw["Raw Datasets"] --> PyETL["Python/Pandas ETL"]
        PyETL -->|"Human-Approved Batch Only"| PG_Op
    end

    subgraph SyntheticStream["Isolated Synthetic Streaming Pipeline"]
        SimGen["Synthetic Berlin Generator"] --> SparkProc["PySpark Structured Streaming"]
        SparkProc --> LocalOut["Parquet + Rejected JSON + latest_metrics.json"]
        LocalOut -->|"Read-Only Summary"| Express
    end
```

---

## PySpark Streaming Architecture

The `/streaming/` module provides an isolated near-real-time synthetic stream demonstration (`is_synthetic = true`, fictional Berlin corridor coordinates) and **never ingests real user GPS updates** or modifies Supabase PostgreSQL tables:

1. **`streaming/producer.py`:** Emits JSON micro-batches containing normal coordinates alongside intentional anomalies (duplicate `event_id`, out-of-range latitude `> 90`, negative accuracy, future timestamps).
2. **`streaming/schema.py` & `streaming/validation.py`:** Enforces typed Spark `StructType` and deterministic row validation rules, routing invalid events to rejected outputs with explicit reason codes.
3. **`streaming/stream_processor.py`:** Runs Structured Streaming (`--available-now` or continuous micro-batch), performs `dropDuplicates(["event_id"])` with watermarking, computes 1-minute tumbling window aggregates, writes `streaming/output/valid_parquet/` and `streaming/output/rejected_json/`, and publishes `streaming/output/latest_metrics.json` (using snake_case keys such as `valid_event_count`).
4. **`src/server/routes/streaming.ts`:** Reads `latest_metrics.json` on authenticated `/api/streaming/summary` requests and maps `valid_event_count` → `validEventCount` for display in the AI Monitoring dashboard.

```mermaid
flowchart LR
    Prod["streaming/producer.py (Berlin Synthetic Events + Fault Injections)"] -->|"NDJSON Micro-Batches"| InputDir["streaming/input/"]
    InputDir -->|"spark.readStream"| Proc["streaming/stream_processor.py (Schema + Validation + Watermark + dropDuplicates)"]
    Proc -->|"Valid Events"| Parquet["streaming/output/valid_parquet/"]
    Proc -->|"Invalid / Out-of-Range"| Rejected["streaming/output/rejected_json/"]
    Proc -->|"1-Min Tumbling Windows"| Metrics["streaming/output/latest_metrics.json (valid_event_count)"]
    Metrics -->|"GET /api/streaming/summary (snake_case -> camelCase)"| UI["Authenticated Monitoring Dashboard"]
```

---
---

# Day 13 – Final Project Status

**Date:** 13 December 2026  
**Development Status:** Completed within the approved academic scope  
**Verified Commit:** `8e5d3f8`  
**Demonstration Environment:** GitHub Codespaces

## Final Testing Results

| Test Suite | Passed | Failed |
|---|---:|---:|
| TypeScript regression | 88 | 0 |
| Python ETL | 16 | 0 |
| PySpark streaming | 5 | 0 |
| PostgreSQL functional safety (previously verified) | 28 | 0 |
| **Total** | **137** | **0** |

The final regression session successfully executed 109 automated tests. Combined with the 28 previously verified PostgreSQL tests, SafeStride recorded 137 successful tests across its testing checkpoints.

TypeScript compilation and the production build passed successfully. The production build transformed 1,743 modules in 2.21 seconds.

## Final Implementation Status

| Component | Status |
|---|---|
| Frontend and backend | Operational |
| Supabase authentication | Operational |
| PostgreSQL – 17 tables and 218 attributes | Implemented |
| Firebase Firestore | Operational |
| External ETL pipeline | Implemented within approved scope |
| PySpark structured streaming | Tested successfully |
| Gemini AI assistant | Operational |
| Persistent AI monitoring | Operational |
| GPS and OpenStreetMap | Operational |
| Nearby safety services | Operational |
| Emergency email notifications | Verified within test-domain restrictions |
| Automatic emergency location sharing | Verified |
| Recipient access revocation | Verified |
| AI evaluation framework | Implemented |
| Token optimization framework | Implemented |

## Final Academic Documentation

- [Final Technical Report](FINAL_TECHNICAL_REPORT.md)
- [Academic Defence Guide](ACADEMIC_DEFENCE_GUIDE.md)
- [Development Log](DEVELOPMENT_LOG.md)
- [Prompt History](SPECIFICATIONS%20%28PROMPT_HISTORY%29.md)
- [Database Design](DATABASE_DESIGN.md)
- [Data Dictionary](DATA_DICTIONARY.md)
- [Database Normalization](DATABASE_NORMALIZATION.md)
- [Database Testing](DATABASE_TESTING.md)
- [System Architecture](SYSTEM_ARCHITECTURE.md)
- [Data Pipeline](DATA_PIPELINE.md)
- [Firestore Design](FIRESTORE_DESIGN.md)
- [AI Evaluation and Token Optimization](AI_EVALUATION.md)
- [ETL Documentation](etl/README.md)
- [PySpark Streaming Documentation](streaming/README.md)

## Final Security Status

The private `.env` file is ignored and untracked. No commits involving this file were found in the available Git history. Only `.env.example` is tracked among the inspected environment files.

These checks do not constitute a comprehensive security audit.

## Project Conclusion

SafeStride demonstrates the practical application of relational and NoSQL database technologies, database normalization, data integrity, authentication, ETL processing, structured streaming, AI-assisted development, AI evaluation and token optimization.

The application is ready for academic submission and demonstration through GitHub Codespaces.

SafeStride remains an academic prototype and is not a certified emergency response or medical application. Previously documented deployment limitations remain applicable.

---
---

# UML System Modelling

## UML Use Case Diagram

```mermaid
flowchart LR
    U["Registered User"]
    T["Trusted Emergency Contact"]
    V["Public Visitor"]

    subgraph SS["SafeStride System"]
        UC1(["Register and Login"])
        UC2(["Manage Profile"])
        UC3(["Manage Emergency Contacts"])
        UC4(["Activate SOS"])
        UC5(["Share Live Location"])
        UC6(["Resolve or Cancel SOS"])
        UC7(["View Nearby Safety Services"])
        UC8(["Access Educational Resources"])
        UC9(["Track PCOS Symptoms"])
        UC10(["Use AI Assistant"])
        UC11(["View AI Monitoring"])
        UC12(["Accept Contact Invitation"])
        UC13(["View Shared Location"])
        UC14(["Withdraw Consent"])
        UC15(["View Landing Page"])
    end

    U --- UC1
    U --- UC2
    U --- UC3
    U --- UC4
    U --- UC5
    U --- UC6
    U --- UC7
    U --- UC8
    U --- UC9
    U --- UC10
    U --- UC11

    T --- UC12
    T --- UC13
    T --- UC14

    V --- UC15
    V --- UC1
```

The use case diagram uses Mermaid-compatible notation to illustrate the actors, system boundary and interactions with SafeStride.

## UML Sequence Diagram – Personal Safety SOS

```mermaid
sequenceDiagram
    actor U as SafeStride User
    participant F as React Frontend
    participant G as Browser GPS
    participant B as Express Backend
    participant A as Supabase Auth
    participant P as PostgreSQL
    participant R as Resend Email
    actor T as Trusted Contact

    U->>F: Activate Personal Safety SOS
    F->>U: Request location consent
    U->>F: Grant consent
    F->>G: Request location
    G-->>F: Return coordinates
    F->>B: Submit authenticated SOS request
    B->>A: Validate user identity
    A-->>B: Authentication confirmed
    B->>P: Create SOS event and tracking session
    P-->>B: Return identifiers
    B-->>F: Confirm active SOS

    F->>B: Request automatic location sharing
    B->>P: Validate contacts and create share tokens
    B->>R: Send temporary location links
    R-->>T: Deliver emergency email

    loop While tracking is active
        G-->>F: Updated coordinates
        F->>B: Submit location update
        B->>P: Store validated location
    end

    T->>B: Open temporary share link
    B->>P: Validate token and retrieve location
    P-->>B: Return authorized location
    B-->>T: Display shared location map

    U->>F: Resolve SOS
    F->>B: Request SOS resolution
    B->>P: Resolve event and revoke sharing
    B-->>F: Confirm resolution
    T->>B: Request location again
    B-->>T: Access no longer available
```

The sequence diagram illustrates the successful logical workflow between SafeStride components. Initial contact onboarding requires consent and verification. Subsequent emergency sharing links do not require another OTP.

SafeStride remains an academic prototype and does not directly dispatch emergency services.

---
## Day 14 — Professor Feedback Revision (Prompt 41)

The signed-in workspace uses a top module navigation and contextual left navigation. Education displays account-backed lesson progress; the AI Assistant lists saved prompts in its sidebar for explicit reuse. Survivor safety checklist steps may be saved or deleted privately when the user explicitly chooses. SOS now opens directly into consent-based Personal Safety, with no simulation activation control in the ordinary interface. The old simulation backend and historical records remain for academic regression and audit purposes. Apply Migration 009 before testing new checklist persistence. Previous test counts describe their historical checkpoints; the new live verification remains pending.

---

## Day 14 — Private conversations, personal wellness and learning presentation (22 December 2026)

This follow-up supersedes earlier statements that all AI chats are ephemeral and that the user-facing PCOS tracker only uses fictional data. Unsaved chat is still session-only. Users may explicitly save a full conversation (all displayed questions, replies and references), reopen it from the AI module's left sidebar, and permanently delete the saved snapshot. Reusable saved prompts remain separate. Saving or reading a transcript invokes no Gemini calls. Saved records persist after Quick Exit or sign-out; users must knowingly opt in.

Personal wellness tracking now records only explicitly submitted self-reported observations in a separate owner-restricted PostgreSQL table, `private_wellness_logs`. The legacy `pcos_logs` sample-only table, its constraints and academic endpoint remain unchanged in purpose. Personal records begin empty, are never mixed with synthetic or public analytics, and are not submitted to Gemini or Firestore. This journal does not diagnose, predict or recommend treatment. No patient dataset is imported.

Learning modules retain their actual review status: bundled introductory lessons are available, with an unobtrusive informational notice and institutional sources; they are not described as independently reviewed or published verified resources until the review and publication steps are completed. Existing learning progress and consent controls remain intact.

Migration `010_saved_conversations_and_private_wellness.sql` adds two RLS-protected tables, without modifying applied migrations. Based on the previous observed 23 tables/278 columns plus migration 009 (1 table/3 columns), the expected post-010 DDL inventory is **26 tables and 298 columns** (24/281 + 2/17). Confirm this against the live database rather than treating it as live evidence.

Validation: 7/7 targeted Node tests passed (5 new checks, 2 earlier save-question checks). The full TypeScript compilation, production build, live migration, rollback SQL verification and authenticated browser tests remain to be executed in the user's VS Code/Supabase environment. No credentials, packages or provider configuration changed.

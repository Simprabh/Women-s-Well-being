# Women's-Well-being (SafeStride)
# Project Background
After much deliberation on how we can help the world, our group decided to work on women's well-being. Among the key things that led to our decision was violence against women. According to the United Nations, about 840 million women globally have experienced violence, which is about 1 in every 3 women. With this in mind, we decided to come up with a digital product (webpage or App) that will offer educational resources and emergency services for women in need.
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

| Technology | Functionality |
|---|---|
| React | Develops the user interface. |
| TypeScript | Supports structured and type-safe application development. |
| Tailwind CSS | Controls the design and appearance of the application. |
| Node.js | Runs server-side application logic. |
| Express.js | Handles backend requests and API endpoints. |
| PostgreSQL | Stores and manages relational data. |
| Supabase | Provides hosted PostgreSQL and authentication services. |
| Firebase Firestore | Stores flexible public educational content. |
| Gemini API | Provides AI assistant functionality. |
| Python and Pandas | Planned tools for data cleaning and transformation. |
| Google AI Studio | Supports AI-assisted application development. |
| GitHub | Supports version control and project collaboration. |
| Visual Studio Code | Supports code editing and local development. |

# Proposed System Architecture

SafeStride follows a three-tier architecture consisting of:

- Presentation layer: User interface developed using React and TypeScript.
- Application layer: Backend developed using Node.js and Express.
- Data layer: PostgreSQL and Firebase Firestore.

```mermaid
flowchart TD
    A[SafeStride User] --> B[React Frontend]
    B <--> C[Node.js and Express Backend]
    C <--> D[Supabase Authentication]
    C <--> E[(PostgreSQL)]
    C <--> F[(Firebase Firestore)]
    C <--> G[Gemini API]
    H[External Data Sources] --> I[ETL Pipeline]
    I --> E
    I --> F
```
# Database Technologies

### PostgreSQL - Relational Database

PostgreSQL serves as the primary relational database for SafeStride and is hosted through Supabase.

The database was designed during Day 2, successfully installed and connected to the application during Day 3, and extended with additional database integrity controls during Day 4.

| Database Component | Result |
|---|---:|
| Application tables | 12 |
| Database attributes | 129 |
| Database relationships | 12 |
| Tables with Row-Level Security | 12 |
| Security policies | 26 |
| Initial fictional records | 30 |
| Expected current records | 36 |

The expected current record count assumes that the remaining database tables are unchanged following Day 4 testing.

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

PostgreSQL currently supports user profile management, emergency contact CRUD operations, demonstration SOS events, simulated notifications, historical SOS records, data persistence and SQL analysis.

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

The remaining application modules will be connected to their respective databases during subsequent development days.
### Firebase Firestore - NoSQL Database

Firestore will serve as a complementary database for public educational resources.

Unlike PostgreSQL, Firestore stores data in collections and documents with flexible fields.

Proposed data includes:

- Self-defence tutorials
- Educational articles
- PCOS educational materials
- Public awareness campaigns
- Frequently asked questions
- Public support resources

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

The relational database design consists of 12 application tables, 129 attributes and 12 relationships, including the relationship with the external Supabase authentication table.

The detailed database structure, attributes, constraints and relationships are documented in DATABASE_DESIGN.md and DATA_DICTIONARY.md.

## Entity Relationship Diagram (ERD)

An Entity Relationship Diagram was developed during Day 2 to illustrate the database tables, primary keys, foreign keys and relationships.

## Database Normalization

The database was designed using the principles of:

- Unnormalized Form (UNF).
- First Normal Form (1NF).
- Second Normal Form (2NF).
- Third Normal Form (3NF).

Ten application tables were assessed as satisfying Third Normal Form. Controlled denormalization was retained in sos_notifications and ai_usage to support ownership validation, data integrity and consistent AI monitoring.

The normalization process and its practical examples are documented in DATABASE_NORMALIZATION.md.

## SQL Implementation

## SQL Implementation

The following database files were prepared during Days 2, 3 and 4:

| File | Purpose |
|---|---|
| database/schema.sql | Defines the 12 application tables, relationships, constraints, indexes, functions and triggers. |
| database/security_policies.sql | Defines Row-Level Security policies and database access permissions. |
| database/seed_data.sql | Provides 30 initial fictional test records across the application tables. |
| database/showcase_queries.sql | Provides nine practical SQL demonstrations. |
| database/DATABASE_TESTING.md | Documents planned database tests and practical testing results. |
| database/install_database.sql | Combines the database schema and security policies into a single installation transaction. |
| database/migrations/001_day4_atomic_sos_and_guards.sql | Implements atomic SOS transactions, duplicate prevention, lifecycle integrity and timestamp protection. |

The SQL demonstrations include CRUD operations, joins, aggregate functions, subqueries, Common Table Expressions and transactions.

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

Simultaneous concurrency testing, comprehensive security testing and database crash-recovery testing have not yet been conducted.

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
| PCOS Health | Fictional symptoms and health measurements | Planned health summaries and trends |
| GBV Support | Support category or relevant region | Planned relevant support resources |
| AI Assistant | User question | Planned AI-generated response |
| AI Monitoring | Token usage and response time | Planned performance and cost reports |

The authentication, user profile, emergency contact and Demonstration Mode SOS data flows are currently operational.

The remaining database integrations are scheduled for subsequent development days.

# ETL Workflow

ETL stands for Extract, Transform and Load.

### Extract

Collect relevant public datasets and educational resources from authorized and credible sources, such as UN Women, WHO and official health organizations.

### Transform

- Remove duplicate records.
- Handle missing values.
- Standardize data formats.
- Validate data types.
- Check data quality.
- Organize information into suitable structures.

### Load

Load structured statistical data into PostgreSQL and flexible public educational resources into Firestore.

```mermaid
flowchart LR
    A[External Data Sources] --> B[Extract]
    B --> C[Transform]
    C --> D[Load]
    D --> E[(PostgreSQL)]
    D --> F[(Firestore)]
    E --> G[Application and Analysis]
    F --> G
```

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

For example, when a user records PCOS symptoms, the application will validate the information, store it in PostgreSQL and use SQL queries to generate health summaries.

# AI Agentic Output Evaluation

AI-generated outputs will be evaluated using the following criteria:

- Accuracy
- Relevance
- Completeness
- Safety
- Response time
- Consistency
- Token consumption
- Cost efficiency

AI-generated health and safety information must be reviewed carefully to reduce misinformation and harmful recommendations.

The AI assistant will not replace healthcare professionals, emergency services or qualified support organizations.

## Token Usage Optimization

The project will investigate ways to reduce unnecessary AI token consumption through:

- Clear and concise prompts.
- Limiting unnecessary conversation history.
- Controlling response length.
- Reusing suitable existing responses.
- Retrieving only relevant information.
- Monitoring input and output token consumption.

Actual token usage and cost savings will be recorded when measurable API usage data becomes available.
## AI-Assisted Development Evaluation

Google AI Studio has been used to support application planning, frontend development, relational database design, authentication, emergency contact management and atomic SOS integration.

| Development Day | Number of Prompts | Execution Time |
|---|---:|---:|
| Day 1 | 2 | 263 seconds |
| Day 2 | 6 | 773 seconds |
| Day 3 | 1 | 358 seconds |
| Day 4 | 3 | 469 seconds |
| **Total** | **12** | **1,863 seconds** |

The cumulative reported AI execution time across the first four development days was 31 minutes and 3 seconds.

### Day 4 AI Evaluation

| Prompt | Purpose | Execution Time | Overall Decision |
|---|---|---:|---|
| Prompt 10 | Emergency contact and SOS implementation | 282 seconds | Approved with corrections |
| Prompt 11 | Atomicity, security and database integrity corrections | 120 seconds | Approved following manual testing |
| Prompt 12 | Final application integration status update | 67 seconds | Approved following visual verification |
| Total | | 469 seconds | |

Human review identified weaknesses in database normalization, data integrity, security, privacy, AI cost calculations, transaction atomicity and database testing.

Corrective prompts were submitted to address these weaknesses.

To reduce unnecessary AI interactions, I consolidated multiple identified corrections into individual corrective prompts rather than submitting separate prompts for each issue.

The corrected outputs were evaluated through human review, manual application testing and practical PostgreSQL testing.

Actual token consumption and API expenditure were not available. Therefore, numerical claims about token savings and cost reduction cannot yet be made.

The detailed prompt evaluations are documented in AI_EVALUATION.md, while the original prompts are recorded in SPECIFICATIONS (PROMPT_HISTORY).md.

# Data Privacy and Security

SafeStride will handle potentially sensitive personal information. The proposed security measures include:

- Secure user authentication.
- Row-level security in PostgreSQL.
- Appropriate database access permissions.
- Secure management of API keys.
- User consent for location sharing.
- Data minimization.
- Protection of personal health information.
- Avoiding unnecessary disclosure of sensitive information to AI services.

The development and testing stages will use fictional or appropriately anonymized data.

## Development Roadmap

| Day | Development Activities | Status |
|---|---|---|
| Day 1 | Project planning, system architecture, frontend development and documentation | Completed |
| Day 2 | Relational database design, ERD, normalization and SQL scripts | Completed |
| Day 3 | Supabase PostgreSQL integration, email authentication and user profile management | Completed |
| Day 4 | Emergency contact CRUD, atomic SOS transactions, simulated notifications and database integrity testing | Completed |
| Day 5 | Firebase Firestore integration, external data collection and ETL pipeline | Planned |
| Day 6 | PCOS data management and Gemini AI integration | Planned |
| Day 7 | Comprehensive testing, AI evaluation, security improvements and token optimization | Planned |
| Day 8 | Final system integration, documentation and presentation | Planned |

**Overall development progress: 50% (4 of 8 planned development days completed).**

# Current Development Status

## Completed

### Day 1 – System Planning and Frontend Development

- Initial system planning.
- Three-tier system architecture.
- Frontend development.
- Landing page and dashboard design.
- Registration and login interfaces.
- Main application module interfaces.
- Basic client-side email validation.
- Initial AI output evaluation and corrective prompting.
- GitHub repository integration.

### Day 2 – Relational Database Design

- Identification of 12 database entities.
- Definition of 129 database attributes.
- Establishment of 12 database relationships.
- Primary and foreign key identification.
- Entity Relationship Diagram development.
- Database normalization.
- Data dictionary preparation.
- PostgreSQL schema generation.
- Row-Level Security policy preparation.
- Fictional sample data preparation.
- Preparation of nine SQL showcase queries.
- Preparation of 17 database testing cases.
- AI-generated output evaluation and corrective prompting.

### Day 3 – Supabase Integration and Authentication

- Supabase project configuration.
- Successful installation of 12 PostgreSQL tables.
- Installation of 26 database security policies.
- Verification of Row-Level Security across all 12 tables.
- Successful connection between SafeStride and Supabase.
- Email registration, confirmation and authentication.
- Automatic user profile creation.
- User profile retrieval and updating.
- Successful data persistence verification.
- Installation of 30 fictional database records.
- Creation of two fictional test accounts.
- Session management and Quick Exit testing.
- Password recovery email testing.
- Automatic profile deletion through administrative account deletion.
- Seven successful initial database security tests.
- Demonstration of the four fundamental CRUD operations.
- Execution of four selected SQL showcase queries.
- AI agentic output evaluation.

### Day 4 – Emergency SOS and Contact Management

SafeStride allows authenticated users to manage up to five emergency contacts through PostgreSQL.

The implemented functionality includes:

- Creating, retrieving, updating and deleting emergency contacts.
- Activating and deactivating emergency contacts.
- Assigning unique contact priority positions.
- Creating demonstration SOS events.
- Generating simulated notifications for active emergency contacts.
- Resolving and cancelling active SOS events.
- Retrieving historical SOS events and associated notifications.
- Preventing multiple active SOS events for the same user.
- Protecting historical SOS timestamps.

SOS events and their associated simulated notifications are created within a single PostgreSQL transaction using the fn_trigger_demo_sos function.

**Safety Notice:** SafeStride currently operates strictly in Demonstration Mode. No actual emergency alerts, SMS messages or emails are sent, and no GPS coordinates are collected.
## Planned
### Day 5 – Firebase Firestore and ETL

- Firebase Firestore integration.
- Public educational resource management.
- External data extraction.
- Data cleaning and transformation.
- Data loading and ETL monitoring.

### Day 6 – PCOS Data Analysis and Gemini AI

- PCOS database integration.
- Health data analysis using fictional records.
- Gemini API integration.
- AI assistant functionality.
- AI usage and evaluation monitoring.

### Day 7 – Testing, Security and Optimization

- Comprehensive database integrity testing.
- Comprehensive Row-Level Security testing.
- Execution of the remaining five SQL showcase queries.
- Outstanding authentication tests.
- AI performance evaluation.
- Token consumption and cost monitoring.

### Day 8 – Final Integration and Presentation

- Final application integration.
- Final functionality testing.
- Project documentation.
- Project presentation and demonstration.

# Project Limitations

SafeStride is currently an academic prototype under development.

Although Supabase authentication, PostgreSQL integration, emergency contact management and atomic SOS functionality are operational, the application is not yet ready for production deployment.

The Emergency SOS module operates exclusively in Demonstration Mode. It does not contact emergency services, dispatch real SMS messages or emails, or collect GPS coordinates.

Direct PostgREST permissions still allow authenticated users to perform certain operations on their own SOS records outside the atomic SOS function.

Simultaneous concurrency testing, comprehensive cross-user write testing and additional security hardening remain outstanding.

Deleting emergency contacts removes their associated historical notification records through cascading deletion.

Additional contact validation, maximum contact capacity and zero-active-contact scenarios require further testing.

The public health endpoint does not execute a live authenticated SOS transaction.

Firebase Firestore, Gemini AI and live ETL pipelines have not yet been integrated.

PCOS records, GBV statistical observations and AI monitoring records currently consist of fictional demonstration data.

Actual AI token consumption and financial expenditure have not yet been measured.

The Quick Exit functionality does not erase browser history or router logs.

SafeStride is not intended to replace emergency services, healthcare professionals or qualified support organizations.
---

# Day 5 – Firebase Firestore and External ETL Implementation

**Status:** Completed within the approved demonstration scope.

**Implementation dates:** December 6–7, 2026.

Day 5 extended SafeStride through the successful integration of Firebase Firestore, implementation of an external Python ETL pipeline and controlled loading of real statistical observations into PostgreSQL.

SafeStride now demonstrates polyglot persistence by combining relational and NoSQL database technologies within a single application.

## Key Achievements

- Configured a live Firebase Firestore database.
- Implemented five NoSQL collection schemas.
- Configured restricted read-only backend access.
- Deployed 20 Firestore composite indexes.
- Verified live Firestore connectivity.
- Implemented authenticated educational resource API endpoints.
- Developed a modular Python ETL pipeline.
- Supported CSV, JSON and Excel data processing.
- Processed 80,132 external records during general ETL dry runs.
- Implemented statistical validation and source approval controls.
- Successfully imported 325 real World Bank statistical observations into PostgreSQL.
- Prepared five candidate Firestore educational resources.
- Manually published one public German helpline document.
- Confirmed successful live helpline retrieval through the SafeStride application.
- Preserved the existing PostgreSQL database architecture.
- Maintained privacy and security controls for sensitive clinical information.
- Evaluated AI-generated outputs and implemented corrective improvements.

# Updated Technology Stack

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
| Gemini API | AI assistant | Planned for Day 6 |
| Google AI Studio | AI-assisted development | In use |
| GitHub | Version control | In use |
| VS Code | Local development | In use |

# Updated System Architecture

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
    W -. Future Automated Loading .-> G

    X[Authorized Administrator] --> G

    C -. Planned Day 6 Integration .-> Y[Gemini API]
```

The architecture distinguishes operational user information, external statistical information, public educational resources and planned AI functionality.

# Database Technologies

## PostgreSQL – Relational Database

PostgreSQL remains the primary relational database for SafeStride.

It stores structured information that requires relationships, integrity constraints, transactional consistency and controlled access.

The existing database architecture contains:

| Database component | Quantity |
|---|---:|
| Application tables | 12 |
| Attributes | 129 |
| Defined relationships | 12 |
| Row-Level Security policies | 26 |

The original relational database architecture was preserved during Day 5.

PostgreSQL supports:

- User profile management.
- Emergency contact management.
- Demonstration SOS events.
- Simulated emergency notifications.
- Fictional PCOS symptom records.
- Verified external statistical sources.
- GBV statistical observations.
- ETL monitoring.
- Planned AI usage and evaluation monitoring.

## Firebase Firestore – NoSQL Database

Firebase Firestore complements PostgreSQL by storing flexible document-oriented educational resources.

The Firestore database is hosted in Frankfurt, Germany.

| Collection | Purpose | Current status |
|---|---|---|
| awareness_articles | Safety awareness information | Unpublished demonstration document |
| self_defence_resources | Personal safety education | Candidate prepared |
| pcos_resources | PCOS educational information | Candidate prepared |
| gbv_support_resources | Support service information | Candidate prepared |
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

# External Data Sources

| Source | Dataset | Records processed | Current status |
|---|---|---:|---|
| World Bank Gender Data Portal | Violence-related statistics | 45,143 | 325 approved observations imported |
| UNODC Data Portal | Violent and sexual crime statistics | 34,974 | Processed locally; import deferred |
| Published PCOS research | Supplementary clinical research data | 15 | Local research reference |
| Individual PCOS dataset | Clinical observations | Not processed | Awaiting provenance and reuse approval |
| Official public organizations | Educational resource candidates | 5 documents | One manually published helpline |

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
    F -. Planned Automated Publication .-> H[(Firestore)]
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

PostgreSQL loading was successfully demonstrated through two approved World Bank imports.

The Firestore automated loading mechanism was implemented but was not executed against the live database.

One public helpline document was manually published through the Firebase console.

# ETL Processing Results

## General Dry-Run Results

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
| Final corrective implementation | 40,206 |

The final structurally valid observation count increased by approximately 144.03% compared with the initial implementation.

This improvement resulted from expanded measurement-unit support and corrected classification rules rather than changes to the original source data.

# Actual PostgreSQL Import Results

Two World Bank statistical indicators were selected for controlled loading.

| Indicator code | Description | Records loaded |
|---|---|---:|
| SG.VAW.1549.ME.ZS | Intimate partner violence during the previous 12 months among ever-partnered women aged 15–49 | 163 |
| SG.VAW.1549.LT.ME.ZS | Lifetime intimate partner violence among ever-partnered women aged 15–49 | 162 |
| **Total** | | **325** |

## Import Performance

| Metric | Result |
|---|---:|
| Approved observations | 325 |
| Successfully loaded observations | 325 |
| Rejected observations | 0 |
| Selected batch loading success rate | 100% |

The 100% loading success rate applies only to the selected and approved statistical observations.

It does not represent the percentage of the entire World Bank dataset imported.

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
| Automatically loaded documents | 0 |
| Manually published public documents | 1 |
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

# Updated Security and Privacy Architecture

The Day 5 implementation maintained the following security controls:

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
- Restrictions on individual clinical dataset processing.
- Small-cell suppression for sensitive aggregate health statistics.
- Controlled database loading procedures.

Individual clinical records were not uploaded to either application database.

# AI Agentic Output Evaluation

Google AI Studio was used to develop and improve the Firestore integration and external ETL pipeline.

The generated outputs were evaluated through:

- Human technical review.
- Automated testing.
- Actual dataset processing.
- Database configuration verification.
- Statistical validation.
- Controlled database imports.
- Live application testing.
- Security and privacy review.

The initial ETL implementation required corrective improvements to measurement-unit standardization, statistical classification, privacy protection and loading procedures.

Human review remained necessary before database publication.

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

# Token Usage Minimization

The following strategies were applied during Day 5 to reduce unnecessary AI interactions:

- Structured development prompts.
- Consolidated corrective instructions.
- Targeted code modifications.
- Preservation of existing application functionality.
- Local processing of external datasets.
- Synthetic automated test fixtures.
- Structured ETL reports.
- Reusable processing components.
- Manual database configuration.
- Controlled reduction of unnecessary development scope.

## Recorded AI Execution Time

| Development day | Recorded execution time |
|---|---:|
| Day 1 | 263 seconds |
| Day 2 | 773 seconds |
| Day 3 | 358 seconds |
| Day 4 | 469 seconds |
| Day 5 | 1,613 seconds |
| **Total** | **3,476 seconds** |

The cumulative recorded execution time was 57 minutes and 56 seconds.

The total excludes the unconfirmed execution duration of Prompt 16.

Actual input tokens, output tokens, financial expenditure and numerical token savings remain unavailable.

Execution time must not be interpreted as a direct measurement of token consumption or financial cost.

Detailed AI evaluation results are available in AI_EVALUATION.md.

# Updated Project Documentation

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

# Updated Development Roadmap

The following roadmap supersedes the earlier development status recorded in this README.

| Day | Development objective | Status |
|---|---|---|
| Day 1 | Project planning, frontend architecture and documentation | Completed |
| Day 2 | PostgreSQL database design, normalization and SQL implementation | Completed |
| Day 3 | Supabase integration and authentication | Completed |
| Day 4 | Emergency contact management and atomic demonstration SOS | Completed |
| Day 5 | Firebase Firestore and external ETL integration | Completed within approved scope |
| Day 6 | PCOS analysis and Gemini AI assistant | Pending |
| Day 7 | Comprehensive testing, security and AI optimization | Pending |
| Day 8 | Final integration, documentation and presentation | Pending |

# Updated Project Limitations

This section supersedes the earlier project limitations where the implementation status has changed.

SafeStride remains an academic prototype and is not approved for production deployment.

The Emergency SOS module operates exclusively in Demonstration Mode. It does not dispatch real emergency notifications, contact emergency services or collect GPS coordinates.

Additional SOS security hardening, concurrency testing and cross-user write testing remain outstanding.

Deleting emergency contacts can remove their associated historical notification records through cascading deletion.

The external ETL pipeline has been implemented, but only two approved World Bank indicators have been imported.

The UNODC database import remains deferred pending statistical classification and reuse approval.

Individual PCOS dataset processing remains deferred pending provenance, reuse and privacy approval.

Supplementary PCOS research information remains local reference material.

The Firestore database is operational, but only one public helpline has been manually published.

Four candidate educational resources remain unpublished.

Automated Firestore loading has not been executed against the live database.

The controlled Firestore loader requires additional project-target verification and write-safety improvements.

The manually published Firestore document identifier requires reconciliation before future automated loading.

Gemini AI assistant integration and actual AI usage monitoring remain planned for subsequent development days.

Actual AI token consumption and financial expenditure have not yet been measured.

The final AI-reported automated test suites have not all been independently reproduced.

The Quick Exit functionality does not erase browser history or router logs.

SafeStride is not intended to replace emergency services, healthcare professionals or qualified support organizations.

# Day 5 Conclusion

Day 5 successfully extended SafeStride from a relational database application into a multi-database application supported by an external ETL pipeline.

The project now demonstrates practical integration of PostgreSQL and Firebase Firestore, external statistical data processing, controlled database loading, source traceability, privacy protection and AI-assisted development evaluation.

A total of 325 approved real World Bank statistical observations were successfully imported into PostgreSQL.

Live NoSQL integration was demonstrated through successful retrieval of a manually published public helpline document.

The existing application functionality and relational database architecture were preserved.

SafeStride is ready to proceed to Day 6 development within its approved academic demonstration scope.
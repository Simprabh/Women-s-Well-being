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
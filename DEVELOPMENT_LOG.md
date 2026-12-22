# SafeStride – Development Log
## Project Information
- Project: Women's Safety and Well-being
- Application: SafeStride
- Primary Development Tool: Google AI Studio
# Day 1 – System Planning and Frontend Development
## 1. Objectives
The main objective of my Day 1 was to establish the foundation of SafeStride by defining its purpose, designing the initial system architecture and developing the frontend interface.
The focus was on creating a functional application structure before implementing databases, authentication and external services.
## 2. Activities Completed
### 2.1 Project Planning
- I was able to define the purpose and objectives of SafeStride.
- I identified the main application features.
- I developed an eight-day implementation roadmap.
- I selected the proposed database technologies.
- I established the initial system architecture.
- I identified privacy and security requirements.
### 2.2 Technology Selection
The following technologies were selected:
- React for frontend development.
- TypeScript for type-safe programming.
- Tailwind CSS for interface design.
- Node.js and Express for backend development.
- PostgreSQL through Supabase for relational data.
- Firebase Firestore for public educational content.
- Gemini API for the AI assistant.
- Python and Pandas for the proposed ETL workflow.
- GitHub for version control.
Database and external service integrations were scheduled for later development stages.
### 2.3 Frontend Development
I used Google AI Studio to generate the initial application structure and frontend components.
The following interfaces were developed:
- Landing page
- Registration page
- Login page
- User dashboard
- Emergency SOS page
- Self-defence page
- Education and awareness page
- PCOS health page
- GBV support page
- AI assistant page
- Profile settings page
- Legal information modal
Additional components included navigation menus, a footer, notice banners and a quick-exit button.
### 2.4 AI-Assisted Development
I used Google AI Studio to generate code based on structured prompts.
I reviewed the generated outputs to identify missing requirements, design inconsistencies and potential security concerns.
From here, I issued the AI with corrective prompts to improve the application structure and ensure that development remained within the Day 1 objectives.
I personally assessed the generated outputs rather than accepting all AI-generated code without inspection.
## 3. Testing and Evaluation
### 3.1 Interface Testing
The landing page, dashboard and main application interfaces were visually reviewed.
The initial interface structure and navigation were considered suitable for further development.
### 3.2 Login Validation
The login interface was tested using different inputs.
| Test | Observed Result | Status |
|---|---|---|
| Empty email field | Validation message displayed | Passed |
| Invalid email format | Validation message displayed | Passed |
| Valid email format | Authentication not connected | Expected limitation |
| Live account authentication | Not implemented | Pending |
Live registration and authentication testing will be completed after Supabase integration.
### 3.3 Technical Testing
Google AI Studio reported successful application build and TypeScript compilation checks.
It also reported successful responses from the application and health-check endpoint.
These results were reported by the development tool and were not independently reproduced during Day 1.
## 4. Challenges Encountered
### Challenge 1: Authentication Not Connected
The login interface could not authenticate real users because Supabase had not yet been connected.
**Resolution:** Authentication integration was deferred to Day 3, as planned.
### Challenge 2: Browser Console Errors
Browser console warnings and errors were observed during application testing, including WebSocket-related issues.
**Resolution:** The application was refreshed, after which the visible errors disappeared.
I therefore have no permanent resolution until I move further along the development.
### Challenge 3: GitHub Repository Integration
Direct export from Google AI Studio to the shared GitHub repository was not completed successfully. I shared this with the professor.
**Resolution:** The application files were exported manually, transferred into the cloned repository and uploaded through Git commands in Visual Studio Code.
### Challenge 4: GitHub Authentication
GitHub requested browser authentication during the initial push.
**Resolution:** Authentication was completed and the application was successfully pushed to the Timothy branch.
### Challenge 5: README Synchronization
The local README differed from the version available on GitHub.
**Resolution:** I retrieved the updated file using the prompts learned in the previous unit (git pull origin Timothy)
The synchronization was completed without reported merge conflicts.
## 5. GitHub Version Control
I uploaded the application files to my branch inside the shared repository.
Repository:
https://github.com/Simprabh/Women-s-Well-being
Branch: https://github.com/Simprabh/Women-s-Well-being/tree/Timothy
## 6. Database and Architecture Planning
Following academic feedback, additional attention was given to the database requirements of SafeStride.
The proposed database design includes:
- Relational database schema.
- Primary and foreign keys.
- Entity relationships.
- Database normalization.
- SQL queries.
- NoSQL collections and documents.
- Input and output data.
- ETL workflows.
- Application data pipelines.
PostgreSQL was selected as the primary relational database, while Firebase Firestore was proposed as a complementary NoSQL database.
The detailed database schema and entity relationship diagram will be developed during Day 2.
## 7. AI Token Usage
Google AI Studio was used to generate and modify the application code.
However, exact input tokens, output tokens and financial costs were not recorded during Day 1.
Therefore, no numerical claims regarding token consumption or cost savings can be made.
Future development will investigate:
- Concise prompt engineering.
- Reduction of repeated instructions.
- Limiting unnecessary context.
- Monitoring input and output tokens.
- Evaluating AI response quality against token expenditure.
## 8. Privacy and Security
The following security requirements were identified:
- Secure authentication.
- Protection of personal health information.
- User consent for location sharing.
- Secure storage of API credentials.
- Database access restrictions.
- Data minimization.
- Use of fictional data during development.
The environment configuration example and Git ignore rules were reviewed.
However, a comprehensive source code security audit has not yet been completed.
The SOS feature remains a demonstration interface and does not currently contact emergency services or send live notifications.
## 9. Learning Outcomes
Day 1 provided practical experience in:
- Application architecture.
- AI-assisted software development.
- Prompt engineering.
- AI output evaluation.
- Frontend testing.
- GitHub version control.
- Relational and non-relational database planning.
- Data privacy and security planning.
- Technical documentation.
## 10. Day 1 Development Status
| Task | Status |
|---|---|
| Project planning | Completed |
| Frontend architecture | Completed |
| Main application interfaces | Completed |
| Basic interface testing | Completed |
| Email validation testing | Completed |
| AI output review | Completed |
| GitHub integration | Completed |
| README update | Prepared |
| Day 1 documentation | In progress |
| PostgreSQL integration | Pending |
| Firestore integration | Pending |
| Database schema | Pending |
| Live authentication | Pending |
| ETL implementation | Pending |
| Gemini API integration | Pending |
| Comprehensive security testing | Pending |
## 11. Next Steps – Day 2
Day 2 will focus on relational database design.
The planned activities include:
- Identifying database entities.
- Defining table attributes.
- Selecting appropriate data types.
- Establishing primary keys.
- Establishing foreign keys.
- Defining database relationships.
- Developing an Entity Relationship Diagram.
- Applying database normalization.
- Creating a data dictionary.
- Writing PostgreSQL table creation scripts.
- Preparing fictional sample data.
# Day 2 – Relational Database Design
## 1. Objectives
The main objective of Day 2 was to develop a relational database structure capable of supporting the SafeStride application.
My activities focused on identifying database entities, defining attributes and data types, establishing relationships, applying normalization principles, preparing SQL scripts and developing database security policies.
I also focused on ensuring that the database supports AI performance evaluation, token expenditure monitoring and ETL activities.
## 2. Database Architecture
I reviewed the database architecture established during Day 1 and maintained PostgreSQL as the primary relational database.
I selected a polyglot persistence approach in which PostgreSQL will manage structured relational information, while Firebase Firestore will manage public educational resources, awareness materials and GBV helplines.
Supabase Authentication will manage user registration, login and authentication sessions separately from the application tables.
No live database connections were established during Day 2.
## 3. Database Entity Identification
I instructed Google AI Studio to review the proposed database entities and identify any missing tables required to support the application.
Following several reviews and corrections, I approved the following 12 application tables:
| Table | Purpose |
|---|---|
| user_profiles | User information and preferences. |
| emergency_contacts | Trusted emergency contacts. |
| sos_events | Demonstration emergency events. |
| sos_notifications | Simulated emergency notifications. |
| pcos_logs | Structured PCOS symptom measurements. |
| verified_sources | Reference source management. |
| gbv_indicators | Statistical indicator definitions. |
| etl_logs | Data processing and monitoring. |
| gbv_statistics | Gender-based violence statistics. |
| ai_model_pricing | Historical AI model pricing. |
| ai_usage | AI performance and token expenditure monitoring. |
| ai_evaluations | Evaluation of AI-generated responses. |
The final design contains 129 attributes across the 12 application tables.
## 4. Google AI Studio Development Activities
I used six prompts to guide Google AI Studio through the relational database design process.
Rather than accepting the initial AI-generated design immediately, I reviewed the responses and provided additional instructions to correct identified weaknesses.
| Prompt | Activity | Execution Time |
|---|---|---:|
| Prompt 1 | Initial database entity identification and review. | 35 seconds |
| Prompt 2 | Detailed attributes, data types, constraints and relationships. | 77 seconds |
| Prompt 3 | Database design corrections, normalization and ERD preparation. | 75 seconds |
| Prompt 4 | Final relational design, data dictionary and integrity improvements. | 105 seconds |
| Prompt 5 | SQL script generation and database testing preparation. | 133 seconds |
| Prompt 6 | Consolidated corrections following human review of generated files. | 348 seconds |
| **Total** | **Six development prompts** | **773 seconds** |
The total reported AI execution time was 12 minutes and 53 seconds.
This time represents the reported execution duration of the six prompts and does not include the time I spent reviewing the outputs, preparing documentation or making development decisions.
Actual token consumption and API expenditure were not available during this development stage.
## 5. Database Relationships and ERD
I established relationships between the database entities using primary keys, foreign keys and composite foreign keys.
All 12 application tables use UUID primary keys.
The database design includes 12 relationships, including the relationship between the external Supabase authentication entity and user_profiles.
I prepared an Entity Relationship Diagram using Draw.io to illustrate the database structure, attributes, keys and relationship cardinalities.
The ERD was organized into three main areas:
- User safety and health.
- GBV statistics and ETL monitoring.
- AI usage, pricing and evaluation.
## 6. Database Normalization
I reviewed the database structure using First Normal Form, Second Normal Form and Third Normal Form.
Separate tables were introduced for GBV indicators and AI model pricing to reduce unnecessary repetition and improve consistency.
The normalization assessment produced the following results:
| Normalization Level | Number of Tables |
|---|---:|
| Third Normal Form (3NF) | 10 |
| Second Normal Form (2NF) with controlled denormalization | 1 |
| First Normal Form (1NF) with controlled denormalization | 1 |
| **Total** | **12** |
Controlled denormalization was retained in sos_notifications and ai_usage to support ownership enforcement, demonstration-mode restrictions, historical pricing consistency and AI monitoring.
I documented these decisions instead of claiming that every table satisfies Third Normal Form.
## 7. SQL Script Development
I instructed Google AI Studio to generate the following database implementation files.
| File | Purpose |
|---|---|
| schema.sql | Defines database tables, attributes, relationships, constraints, indexes and triggers. |
| security_policies.sql | Defines database permissions and Row-Level Security policies. |
| seed_data.sql | Provides fictional records for prototype testing. |
| showcase_queries.sql | Demonstrates practical SQL queries and database operations. |
| DATABASE_TESTING.md | Defines planned database integrity and security tests. |
I reviewed the generated files individually and identified areas requiring improvement before database implementation.
The SQL scripts were subsequently revised through a consolidated correction prompt.
## 8. Human Review and Corrections
During my review of the AI-generated database files, I identified several issues involving data integrity, security, privacy and AI cost monitoring.
The main corrections included:
- Strengthening ownership enforcement between SOS events and emergency contacts.
- Preventing modifications to protected ownership attributes.
- Restricting SOS functionality to demonstration mode.
- Preventing overlapping AI model pricing periods.
- Protecting historical pricing information.
- Preventing actual AI usage records from referencing fictional pricing.
- Preserving missing measurements as NULL rather than zero.
- Improving ETL record-count validation.
- Restricting public access to verified, non-synthetic statistical information.
- Improving database permissions and Row-Level Security policies.
- Separating fictional prototype records from actual information.
- Improving database testing procedures.

Following these corrections, I reviewed the updated implementation files.
The review was based on inspection of the generated SQL and documentation. The scripts were not executed against a live database.
## 9. Fictional Data and SQL Queries
The generated seed data contains 30 fictional application records distributed across the 12 database tables.
These records are designed to demonstrate database relationships, health measurements, simulated SOS events, statistical observations and AI monitoring activities.
The showcase_queries.sql file contains nine practical SQL query scenarios covering:
- Data selection and filtering.
- DISTINCT operations.
- INNER JOIN operations.
- LEFT JOIN operations.
- GROUP BY and HAVING.
- Aggregate functions.
- Correlated subqueries.
- Common Table Expressions.
- Create, Read, Update and Delete operations.
The expected query results were reviewed, but actual results have not yet been obtained through database execution.
## 10. Database Security and Privacy
I reviewed the proposed database security architecture to ensure that private user information is separated from public reference information.
Row-Level Security policies were prepared for all 12 application tables.
The proposed policies restrict private records to their respective owners and operational information to privileged backend access.
The database design does not retain precise GPS coordinates, user passwords, sensitive AI conversation transcripts or survivor safety plans by default.
PCOS prototype records are restricted to synthetic-data classifications, and SOS functionality remains in demonstration mode.
However, synthetic-data classifications alone cannot establish whether submitted information is genuinely fictional. Therefore, prototype testing must use approved fictional accounts and records.
## 11. AI Monitoring and Token Expenditure
I incorporated database structures to support the evaluation of AI agentic outputs and the monitoring of token expenditure.
The ai_usage table supports the recording of token measurements, response times, request status and estimated API costs.
The ai_model_pricing table supports historical pricing management, while ai_evaluations supports the assessment of accuracy, completeness, relevance, safety, clarity and citation grounding.
The design also prevents cached prompt tokens from being counted twice when calculating reconciled token totals.
Actual AI provider token definitions and pricing information must be verified before live cost monitoring is implemented.
No actual API expenditure or token savings were measured during Day 2.
## 12. ETL and Data Lineage
I developed a relational structure to support future extraction, transformation and loading activities.
The etl_logs table records the number of extracted, valid, rejected and loaded records, together with processing duration and execution status.
The gbv_statistics table references statistical indicators, verified sources and ETL records.
These relationships support data lineage by identifying the origin, meaning and processing history of statistical observations.
No external dataset was imported into a live database during Day 2.
## 13. Database Testing Preparation
I prepared a database testing framework containing 17 planned test cases.
The test cases cover primary keys, foreign keys, duplicate prevention, health measurement validation, SOS ownership, demonstration-mode restrictions, ETL consistency, historical pricing, AI token calculations, database security and synthetic-data isolation.
All test results remain pending because the database has not yet been implemented.
## 14. Documentation
I prepared the following additional documentation files:
| Document | Purpose |
|---|---|
| DATABASE_DESIGN.md | Explains the final relational database structure and architecture. |
| DATA_DICTIONARY.md | Documents all 129 application attributes, data types and constraints. |
| DATABASE_NORMALIZATION.md | Explains normalization, functional dependencies and controlled denormalization. |
The documentation provides a reference for database implementation, testing and future application development.
## 15. Known Issues and Limitations
The following limitations remain at the end of the database design stage:
- PostgreSQL and Firebase Firestore have not been connected.
- SQL scripts have not been executed.
- Database constraints and triggers have not been practically verified.
- Row-Level Security policies have not been tested with authenticated users.
- Repeatable seed data execution requires verification.
- Actual AI token consumption and API expenditure remain unavailable.
- The requested raw Mermaid ERD was not consistently provided by Google AI Studio.
- The database is not approved for production deployment.
## 16. Day 2 Outcomes
| Activity | Status |
|---|---|
| Database entity identification | Completed |
| Attribute and data type definition | Completed |
| Primary and foreign key design | Completed |
| Database relationship design | Completed |
| ERD preparation | Completed |
| Database normalization | Completed |
| SQL script generation | Completed |
| Human review and corrections | Completed |
| Database security policy preparation | Completed |
| Fictional seed data preparation | Completed |
| SQL query preparation | Completed |
| Database testing framework | Completed |
| Database design documentation | Completed |
| Live database implementation | Pending |
| Practical database testing | Pending |
## 17. Next Steps – Day 3
During Day 3, I will focus on implementing the reviewed relational database design through Supabase.
The planned activities include:
- Creating and configuring the Supabase project.
- Executing the PostgreSQL schema.
- Applying database permissions and Row-Level Security policies.
- Configuring Supabase Authentication.
- Creating fictional test accounts.
- Executing the seed data scripts.
- Running SQL showcase queries.
- Testing database integrity and access restrictions.
- Connecting the application to the PostgreSQL database.
- Recording actual test results and correcting implementation issues.
The main objective of Day 3 will be to move from database design to practical implementation and verification.
---

# Day 3 – Supabase Integration, Authentication and Database Testing

## 1. Objectives

The main objective of Day 3 was to connect SafeStride to a live PostgreSQL database through Supabase, implement email authentication, establish secure communication between the application and the database, and conduct initial database functionality and security testing.

## 2. Supabase Project Configuration

I created a Supabase organization and project named SafeStride using the free subscription plan. The database was hosted in the West European region in Ireland.

I configured the project to support database access through the Supabase Data API while maintaining Row-Level Security and restricted database permissions. The project was established for development and academic demonstration purposes.

## 3. Database Schema and Security Installation

I combined the previously generated `schema.sql` and `security_policies.sql` files into a new file named `install_database.sql`.

The combined script was organized within a single database transaction to ensure that the database structure and security policies were installed together.

I executed the script through the Supabase SQL Editor and received a successful execution result.

The installation was subsequently verified through SQL queries.

| Database Component | Actual Result |
|---|---:|
| PostgreSQL tables created | 12 |
| Tables with Row-Level Security enabled | 12 |
| Security policies installed | 26 |
| Database installation | Successful |

All twelve tables were successfully created, and Row-Level Security was confirmed to be enabled on each table.

## 4. AI-Assisted Application Integration

I submitted Prompt 9 to Google AI Studio to implement Supabase integration, email authentication and user profile management.

The AI agent completed the implementation in 5 minutes and 58 seconds.

| Metric | Result |
|---|---|
| Prompt number | 9 |
| Execution time | 358 seconds |
| New source files reported | 5 |
| New dependencies installed | 1 |
| TypeScript validation | Passed |
| Production build | Passed |
| Dependency audit | No vulnerabilities reported |

The TypeScript, build and dependency audit results were reported by Google AI Studio. These checks were not independently repeated in my local development environment.

Actual input tokens, output tokens and financial expenditure were not available.

## 5. Application and Database Connectivity

The AI agent installed the `@supabase/supabase-js` dependency and implemented the necessary frontend and backend components for database communication.

The following source files were created:

- `src/lib/supabaseClient.ts`
- `src/context/AuthContext.tsx`
- `src/server/lib/supabaseServer.ts`
- `src/server/middleware/requireAuth.ts`
- `src/server/routes/profile.ts`

I configured the Supabase project URL and publishable API key through the Google AI Studio Secrets interface using the following environment variables:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

The application was designed to use authenticated user sessions and user-scoped database requests instead of relying on the Supabase service role key for ordinary user operations.

The Supabase authentication redirect URLs were also configured to support email confirmation and password recovery.

## 6. Email Authentication Implementation

The authentication system was connected to Supabase Auth.

The implemented functionality included:

- Email registration.
- Email confirmation.
- Email and password login.
- Password recovery.
- Session management.
- Sign-out functionality.
- Protected application routes.
- Automatic user profile initialization.
- Quick Exit session management.

Public educational pages remained accessible without authentication, while private workspace functionality required an authenticated session.

Passwords were managed by Supabase Auth rather than being stored in the application's `user_profiles` table.

## 7. Fictional Test Account Creation

I manually created two fictional authentication accounts through the Supabase Authentication dashboard.

| Test User | Email Address |
|---|---|
| Nadia Mensah | nadia.test@example.test |
| Claire Moreau | claire.test@example.test |

These accounts were created for development and database testing purposes. Their authentication identifiers were used to establish the relationships between Supabase Auth and the PostgreSQL database.

## 8. Fictional Dataset Installation

I executed the previously generated `seed_data.sql` file to populate the PostgreSQL database with fictional records.

The installation was verified by counting the records in each table.

| Table | Records |
|---|---:|
| user_profiles | 2 |
| emergency_contacts | 3 |
| sos_events | 2 |
| sos_notifications | 3 |
| pcos_logs | 3 |
| verified_sources | 1 |
| gbv_indicators | 2 |
| etl_logs | 3 |
| gbv_statistics | 3 |
| ai_model_pricing | 2 |
| ai_usage | 3 |
| ai_evaluations | 3 |
| **Total** | **30** |

The installed dataset consisted of fictional user profiles, emergency contacts, simulated SOS events, synthetic health records, fictional statistical observations and simulated AI monitoring records.

No real emergency notifications were dispatched, and the AI monitoring records did not represent actual Gemini API usage.

## 9. User Profile Management and Data Persistence

I successfully logged into SafeStride using the fictional Nadia Mensah account.

The application retrieved the corresponding user profile from PostgreSQL and displayed the information within the dashboard and profile settings interface.

I subsequently modified the following profile attributes:

| Attribute | Original Value | Updated Value |
|---|---|---|
| Full name | Nadia Mensah (Synthetic Test User) | Nadia Mensah (Updated Test User) |
| Preferred language | English | French |
| Discreet mode | Disabled | Enabled |

The updated values were verified directly through the Supabase SQL Editor.

I also reopened the application and confirmed that the updated profile information remained available. This demonstrated successful data persistence between the application and PostgreSQL.

The preferred language setting was successfully stored, although full application translation was not tested.

## 10. Session Management and Quick Exit Testing

I tested authentication and session management using both fictional accounts.

After signing out of Nadia's account, I logged into Claire's account and confirmed that the application displayed Claire's corresponding profile information.

I also tested the Quick Exit functionality. The application displayed a neutral screen within the Google AI Studio preview environment. Refreshing the application subsequently returned me to the public homepage.

The Quick Exit interface correctly communicated that the functionality could not erase browser history or router logs.

## 11. Initial Database Security Testing

I conducted seven initial database security tests using simulated authenticated and anonymous PostgreSQL roles.

| Security Test | Expected Result | Actual Result |
|---|---|---|
| Authenticated user reads own profile | Allowed | Passed |
| Authenticated user reads another user's profile | Blocked | Passed |
| Authenticated user updates another user's profile | Blocked | Passed |
| Authenticated user deletes another user's profile | Blocked | Passed |
| User modifies the system-managed synthetic test attribute | Blocked | Passed |
| Authenticated user accesses internal AI usage records | Blocked | Passed |
| Anonymous user accesses private profiles | Blocked | Passed |

The unauthorized profile operations returned no accessible or affected records, while restricted column and table operations produced permission-denied errors.

These results provided initial evidence that Row-Level Security and column-level permissions were functioning as intended.

Comprehensive security testing across all twelve tables remains scheduled for Day 7.

## 12. Registration and Email Confirmation Testing

I tested the registration functionality directly through the SafeStride application using a temporary account with an accessible email address.

The application displayed the expected registration confirmation message, and the confirmation email was successfully received.

After confirming the email address, I successfully logged into the application.

I subsequently verified that a corresponding user profile had been automatically created in PostgreSQL.

The database correctly applied the default values for the newly registered account.

| Attribute | Actual Value |
|---|---|
| discreet_mode_enabled | false |
| is_synthetic_test_user | false |

This demonstrated successful communication between the registration interface, Supabase Auth and the PostgreSQL database.

The temporary account was used exclusively for authentication testing.

## 13. Password Recovery and Account Deletion

I tested the password recovery functionality and successfully received a password recovery email.

However, successful authentication using a newly reset password was not explicitly verified.

Following the registration tests, I deleted the temporary authentication account through the Supabase Authentication dashboard.

I then queried the `user_profiles` table and confirmed that the associated profile had been automatically removed through the `ON DELETE CASCADE` relationship.

Only the two original fictional user profiles remained in the database.

## 14. CRUD Operations Testing

The database integration demonstrated the four fundamental CRUD operations.

| Operation | Implementation | Result |
|---|---|---|
| Create | Automatic profile creation following registration and authentication | Passed |
| Read | Retrieval of existing user profiles | Passed |
| Update | Modification and persistence of profile preferences | Passed |
| Delete | Automatic profile deletion following authentication account deletion | Passed |

Account deletion was performed through Supabase administration rather than through the SafeStride user interface.

## 15. SQL Showcase Testing

I executed four selected SQL showcase queries from the previously prepared `showcase_queries.sql` file.

| Query | SQL Concept | Actual Result |
|---|---|---|
| 1 | SELECT, WHERE and ORDER BY | Two emergency contacts retrieved in the correct priority order |
| 3 | INNER JOIN | Three simulated SOS notification records retrieved from four related tables |
| 5 | Aggregation, GROUP BY and HAVING | Nadia identified as the user with at least two PCOS logs |
| 9 | Transactional CRUD | Temporary contact created and retrieved; original record count preserved |

Query 1 and Query 9 were adapted to reflect Nadia's updated profile name. An explicit READ operation was also included in the transactional CRUD test.

For the aggregation query, the expected user was confirmed, although the individual calculated values were not explicitly recorded.

For the transactional CRUD query, the temporary contact was successfully retrieved, and a subsequent verification confirmed that only the three original emergency contacts remained. The intermediate UPDATE and DELETE results were not separately inspected.

The remaining five showcase queries were deferred to Day 7 to allow more comprehensive database testing during the scheduled evaluation stage.

## 16. Technical Issues and Limitations

During the configuration process, the Google AI Studio preview environment displayed WebSocket connection errors and browser-related warnings.

These messages did not prevent the subsequent authentication and profile management tests. However, a permanent resolution of the WebSocket errors was not independently established.

The following limitations remained at the conclusion of the Day 3 implementation and initial testing:

- Comprehensive database integrity and security testing remained incomplete.
- Duplicate registration and unconfirmed-email resend behaviour were not explicitly tested.
- Successful login following a password reset was not explicitly verified.
- Five SQL showcase queries remained untested.
- Actual AI token consumption and financial expenditure remained unavailable.
- Firebase Firestore had not yet been integrated.
- Gemini AI functionality had not yet been connected to the application.
- SOS notifications remained in Demonstration Mode.
- PCOS and SOS application interfaces had not yet been connected to their respective PostgreSQL tables.
- Live ETL pipelines had not yet been implemented.

## 17. Day 3 Outcomes

Day 3 established a functional connection between SafeStride, Supabase Auth and PostgreSQL.

The database structure designed on Day 2 was successfully installed, populated with fictional records and subjected to initial practical testing.

The application demonstrated functional email authentication, user profile retrieval, profile updates, data persistence, session management and automatic profile creation.

Initial security testing also provided evidence that unauthorized access to private profiles and restricted operational data was prevented.

| Achievement | Result |
|---|---:|
| PostgreSQL tables installed | 12 |
| Database attributes | 129 |
| Database relationships | 12 |
| Tables protected by Row-Level Security | 12 |
| Security policies installed | 26 |
| Fictional records installed | 30 |
| Fictional user accounts retained | 2 |
| Initial security tests passed | 7 |
| Fundamental CRUD operations demonstrated | 4 |
| SQL showcase queries executed | 4 |
| SQL showcase queries deferred | 5 |
| AI prompts submitted | 1 |
| AI execution time | 5 minutes 58 seconds |

## 18. Next Steps – Day 4

Day 4 will focus on implementing the Emergency SOS module and connecting the emergency contact management functionality to PostgreSQL.

The planned activities include:

- Emergency contact creation, retrieval, updating and deletion.
- Emergency contact ownership validation.
- SOS event creation and management.
- Simulated emergency notifications.
- SOS event status management.
- Verification of database relationships and security restrictions.
- Continued protection of sensitive user information.
- AI-assisted implementation evaluation and project documentation.

The Emergency SOS module will remain in Demonstration Mode, without dispatching real emergency notifications or storing precise GPS coordinates.
---

# Day 4 – Emergency Contact Management and Atomic SOS Integration

**Date:** December 2, 2026  
**Development Tool:** Google AI Studio  
**Database:** PostgreSQL via Supabase  
**Development Status:** Completed within the planned Day 4 scope

## 1. Day 4 Objectives

The main objective of Day 4 was to implement emergency contact management and Demonstration Mode SOS functionality using the PostgreSQL database established during Days 2 and 3.

I focused on connecting the existing SOS interface to PostgreSQL, implementing CRUD operations, maintaining data integrity, enforcing user-level security and ensuring that SOS events and their associated simulated notifications were created within a single database transaction.

## 2. AI-Assisted Development

I submitted three prompts to Google AI Studio during Day 4.

| Prompt | Purpose | Execution Time |
|---|---|---:|
| Prompt 10 | Emergency contact management and SOS implementation | 282 seconds |
| Prompt 11 | Human evaluation corrections, atomicity and database integrity | 120 seconds |
| Prompt 12 | Final application integration status update | 67 seconds |
| Total | | 469 seconds |

The total AI execution time was 7 minutes and 49 seconds. The average execution time was approximately 156.33 seconds per prompt.

Exact token consumption and API expenditure were unavailable and were therefore not estimated.

## 3. Emergency Contact Management

I replaced the original placeholder emergency contacts with persistent records retrieved from PostgreSQL.

The implemented functionality includes:

- Creating emergency contacts.
- Retrieving existing emergency contacts.
- Updating contact information.
- Activating and deactivating contacts.
- Deleting emergency contacts.
- Managing a maximum of five contact slots per user.
- Assigning unique priority positions.
- Validating contact information.
- Displaying confirmation and error messages.
- Retrieving stored information after refreshing the application.

All manual testing was conducted using fictional emergency contact information.

## 4. Demonstration Mode SOS Implementation

I implemented the SOS functionality using the existing sos_events and sos_notifications database tables.

When an authenticated user presses the SOS DEMO button, the system creates an SOS event and generates simulated notification records for active emergency contacts.

Inactive contacts are excluded from notification generation.

The application also allows users to resolve or cancel active SOS events and retrieve their historical SOS records.

The functionality remains strictly in Demonstration Mode. No real emergency alerts, SMS messages, emails or GPS coordinates are generated or collected.

## 5. Human Evaluation and AI Corrections

During my evaluation of Prompt 10, I identified that the initial implementation included a non-atomic fallback that created SOS events and notifications through separate database requests.

This introduced the possibility of incomplete database records if the application failed between the two requests.

I also identified areas requiring improvement in database timestamp protection, NULL value validation, duplicate event prevention and direct database access permissions.

I submitted Prompt 11 to correct these issues.

The AI agent removed the non-atomic fallback, strengthened the proposed SQL migration and introduced HTTP 503 error handling when the required PostgreSQL function is unavailable.

I manually reviewed the updated SQL migration before approving its execution.

## 6. PostgreSQL Migration

I reviewed and executed the following migration in Supabase SQL Editor:

`database/migrations/001_day4_atomic_sos_and_guards.sql`

The migration introduced the following database components:

| Component | Purpose |
|---|---|
| fn_trigger_demo_sos | Creates SOS events and simulated notifications within one database transaction |
| fn_enforce_sos_status_transition | Enforces valid SOS lifecycle transitions and timestamp protection |
| uq_sos_events_one_active_per_user | Prevents multiple active SOS events for the same user |
| trg_sos_events_status_transition | Executes lifecycle integrity checks when SOS records are updated |

Before executing the migration, I checked for existing duplicate active SOS events.

The migration was successfully executed on December 2, 2026.

I subsequently verified the existence of both PostgreSQL functions, the unique index and the lifecycle trigger through SQL queries.

## 7. Database Schema and Relationships

The migration strengthened the existing database without introducing additional tables, attributes or relationships.

| Database Component | Total |
|---|---:|
| PostgreSQL tables | 12 |
| Attributes | 129 |
| Relationships | 12 |
| Row-Level Security policies | 26 |
| New PostgreSQL functions | 2 |
| New lifecycle trigger | 1 |
| New unique partial index | 1 |

The new unique partial index replaced the previous non-unique active SOS index.

The main database tables used during Day 4 were user_profiles, emergency_contacts, sos_events and sos_notifications.

The existing primary keys, foreign keys, composite foreign keys and Row-Level Security policies were preserved.

## 8. Backend API Implementation

The AI agent implemented seven authenticated backend API endpoints.

| HTTP Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/contacts | Retrieve emergency contacts |
| POST | /api/contacts | Create an emergency contact |
| PATCH | /api/contacts/:id | Update an emergency contact |
| DELETE | /api/contacts/:id | Delete an emergency contact |
| GET | /api/sos/events | Retrieve SOS event history |
| POST | /api/sos/trigger | Create a demonstration SOS event |
| PATCH | /api/sos/events/:id | Resolve or cancel an SOS event |

The backend uses the existing Supabase authentication middleware and user-scoped database client.

The SOS trigger endpoint exclusively uses the fn_trigger_demo_sos PostgreSQL function to create SOS events and their associated simulated notifications.

## 9. Input and Output Data

| Functionality | Input Data | Output Data |
|---|---|---|
| Contact creation | Name, relationship, phone number, email, priority and active status | New contact record and confirmation message |
| Contact retrieval | Authenticated user identity | Emergency contact list |
| Contact update | Contact ID and updated information | Updated contact record |
| Contact deletion | Contact ID | Deletion confirmation and updated contact list |
| SOS triggering | Authenticated user identity, SOS request, demonstration area label and active contacts | SOS event ID, timestamp, status and simulated notifications |
| SOS resolution | SOS event ID and requested status | Resolved event and resolution timestamp |
| SOS cancellation | SOS event ID and requested status | Cancelled event and completion timestamp |
| SOS history | Authenticated user identity | Historical SOS events and associated notifications |

User identity is derived from the verified authentication token rather than trusting a user ID supplied by the frontend.

## 10. Application Data Pipeline

The Day 4 application data pipeline follows the existing three-tier architecture.

```mermaid
flowchart TD
    A[Authenticated User] --> B[React Frontend]
    B --> C[Node.js and Express Backend]
    C --> D[Authentication and Data Validation]
    D --> E[PostgreSQL via Supabase]
    E --> F[Database Processing]
    F --> G[Backend API Response]
    G --> H[Updated Application Interface]
```

For SOS creation, the backend invokes a PostgreSQL Remote Procedure Call that processes the SOS event and simulated notifications within one transaction.

```mermaid
flowchart TD
    A[User Presses SOS DEMO] --> B[Verify Authentication]
    B --> C[Validate Demonstration Request]
    C --> D[Call fn_trigger_demo_sos]
    D --> E[Acquire Transaction Lock]
    E --> F[Check Existing Active SOS]
    F --> G[Insert SOS Event]
    G --> H[Insert Simulated Notifications]
    H --> I{Transaction Successful?}
    I -->|Yes| J[Commit All Records]
    I -->|No| K[Roll Back All Records]
    J --> L[Display Confirmation]
    K --> M[Display Error Message]
```

## 11. Emergency Contact CRUD Testing

I used the fictional Nadia test account to perform manual emergency contact testing.

I initially retrieved two existing emergency contacts, Amara Okafor and Priya Nair.

I created a third fictional contact named Sarah Test and assigned the contact to priority position 3.

I subsequently updated the contact name to Sarah Updated and changed the relationship to Trusted Friend.

I deactivated the contact and refreshed the application to verify that the updated information remained stored.

I later reactivated and deleted the temporary contact.

| Test | Actual Result | Status |
|---|---|---|
| Retrieve existing contacts | Two existing contacts displayed | Passed |
| Create contact | Third contact successfully added | Passed |
| Update contact | Name and relationship updated | Passed |
| Deactivate contact | Active contact count reduced to two | Passed |
| Data persistence | Updated information retained after refresh | Passed |
| Reactivate contact | Active contact count increased to three | Passed |
| Delete contact | Temporary contact removed | Passed |

All four CRUD operations were successfully demonstrated.

## 12. SOS Functional Testing

I performed two new SOS demonstrations using Nadia's fictional account.

During the first demonstration, Sarah was inactive. The system created one SOS event and two simulated notifications for Amara and Priya.

I verified the corresponding PostgreSQL records and subsequently marked the SOS event as resolved.

During the second demonstration, Sarah was reactivated. The system created another SOS event with three simulated notifications. I subsequently cancelled the event.

| Test | Actual Result | Status |
|---|---|---|
| SOS event creation | Active demonstration event created | Passed |
| Active contact notification generation | Two notifications initially created | Passed |
| Inactive contact exclusion | Sarah excluded from first SOS | Passed |
| PostgreSQL record verification | Event and associated notifications confirmed | Passed |
| SOS resolution | Event marked as resolved | Passed |
| Reactivated contact inclusion | Three notifications generated during second SOS | Passed |
| SOS cancellation | Event marked as cancelled | Passed |
| SOS history retrieval | Three historical events displayed | Passed |

All notification records were generated in Demonstration Mode using the demo_preview channel and simulated delivery status.

## 13. Cascading Deletion Testing

I tested the ON DELETE CASCADE relationship between emergency_contacts and sos_notifications.

Before deleting Sarah, Nadia's SOS history contained seven simulated notification records across three SOS events.

After deleting Sarah, the associated notification was automatically removed, while all three SOS events remained available.

| Parameter | Before Deletion | After Deletion |
|---|---:|---:|
| Nadia's emergency contacts | 3 | 2 |
| Nadia's SOS events | 3 | 3 |
| Notifications in cancelled event | 3 | 2 |
| Nadia's total notifications | 7 | 6 |

The test demonstrated that PostgreSQL maintains referential integrity through cascading deletion.

However, this design also means that deleting an emergency contact removes their associated historical notification records. This is a documented database design trade-off.

## 14. Security and Row-Level Security Testing

I signed into the fictional Claire test account to verify that emergency contacts and SOS records were separated between users.

Claire's account displayed only Lucie Bernard and the existing seeded active SOS event.

I also simulated Nadia's authenticated database role in Supabase SQL Editor and retrieved records from the three Day 4 tables.

| Database Table | Total Records | Nadia's Visible Records |
|---|---:|---:|
| emergency_contacts | 3 | 2 |
| sos_events | 4 | 3 |
| sos_notifications | 7 | 6 |

The results confirmed that the tested Row-Level Security read policies restricted access to records belonging to the authenticated user.

I also tested unauthorized execution of the SOS function using the anonymous database role.

PostgreSQL returned error 42501, confirming that anonymous execution was denied.

Comprehensive cross-user write testing and direct PostgREST access hardening remain outstanding.

## 15. Database Integrity Testing

I performed additional SQL tests to verify the database integrity controls introduced during Day 4.

| Test | Expected Result | Actual Result | Status |
|---|---|---|---|
| RPC without authenticated identity | Authentication rejected | Error 42501 | Passed |
| Duplicate active SOS | Second active SOS rejected | Error 23505 | Passed |
| Reactivation of resolved SOS | Invalid transition rejected | Error 23514 | Passed |
| Modification of triggered_at | Timestamp modification rejected | Error 23514 | Passed |
| Modification of completed resolved_at | Timestamp modification rejected | Error 23514 | Passed |
| Anonymous RPC execution | Permission denied | Error 42501 | Passed |

The duplicate SOS test verified sequential duplicate prevention. Simultaneous multi-request concurrency testing remains scheduled for Day 7.

## 16. ACID and Atomic Transaction Testing

I implemented and tested atomic SOS creation using the fn_trigger_demo_sos PostgreSQL function.

To simulate a transaction failure, I temporarily revoked the authenticated role's INSERT permission on sos_notifications within a database transaction.

I attempted to trigger an SOS using Nadia's authenticated identity.

PostgreSQL successfully reached the notification insertion stage but returned error 42501 because the required INSERT permission was unavailable.

The transaction was rolled back.

I subsequently verified the database record counts and confirmed that the original INSERT permission had been restored.

| Verification | Expected Result | Actual Result |
|---|---|---|
| Total SOS events | 4 | 4 |
| Total simulated notifications | 7 | 7 |
| Original INSERT permission restored | True | True |
| Incomplete SOS event retained | No | No |

This test demonstrated the Atomicity property of ACID by confirming that a failed notification insertion did not leave an incomplete SOS event in the database.

## 17. Final Database Record Counts

Following the completion of Day 4 testing, I verified the record counts of the three main Day 4 database tables.

| Database Table | Day 3 | Day 4 |
|---|---:|---:|
| emergency_contacts | 3 | 3 |
| sos_events | 2 | 4 |
| sos_notifications | 3 | 7 |
| Total | 8 | 14 |

The temporary emergency contact was deleted after testing.

Based on the previous total of 30 records and the six additional retained records, the expected database total is now 36 records across 12 tables, assuming the remaining tables are unchanged.

## 18. Final Application Integration Update

After completing the database tests, I submitted Prompt 12 to remove outdated migration approval messages from the application.

The AI agent updated the dashboard, sidebar, SOS interface, health endpoint and migration header.

I manually refreshed the application and verified that the sidebar displayed:

**Day 4: Contacts & Demo SOS Active**

The dashboard also displayed:

**Day 4 Integration Status — Demonstration Mode Active**

The health endpoint was updated to distinguish manually verified deployment information from runtime health checks.

The public health endpoint does not execute a live authenticated SOS transaction.

## 19. Build and Technical Verification

Google AI Studio reported the following technical results during Day 4:

| Technical Check | AI-Reported Result |
|---|---|
| TypeScript compilation | Passed |
| Production build | Passed |
| Application availability | HTTP 200 |
| Health endpoint availability | HTTP 200 |
| Unauthenticated API requests | HTTP 401 |
| Invalid authentication tokens | HTTP 401 |
| Service role credential usage | None detected |
| Device geolocation usage | None detected |

These technical results were reported by the AI agent and were not independently reproduced through local build commands during this development session.

The manual application and PostgreSQL tests were conducted separately.

Intermittent console errors were observed during application testing. Their causes were not independently investigated or permanently resolved.

## 20. Known Limitations and Outstanding Tasks

The following limitations remain:

- Emergency SOS operates exclusively in Demonstration Mode.
- Direct PostgREST permissions allow authenticated users to perform certain operations on their own SOS records outside the atomic RPC function.
- Simultaneous concurrency testing remains outstanding.
- Comprehensive cross-user write and security testing remains outstanding.
- Contact deletion removes associated historical notification records.
- Additional validation, maximum capacity and zero-active-contact scenarios require further testing.
- Pre-migration HTTP 503 behaviour was not independently tested.
- Exact AI token consumption and expenditure remain unavailable.
- Firebase Firestore, PCOS persistence, Gemini integration and external ETL pipelines remain scheduled for subsequent development days.

The remaining advanced security and database testing tasks will be addressed during Day 7.

## 21. Day 4 Outcome

Day 4 successfully established persistent emergency contact management and atomic Demonstration Mode SOS functionality using PostgreSQL.

I demonstrated CRUD operations, data persistence, relational database relationships, cascading deletion, Row-Level Security read isolation, database constraints, transaction rollback and lifecycle integrity.

I also evaluated the AI-generated implementation, identified technical limitations, requested corrections and manually verified the resulting database functionality.

The existing database architecture was preserved, and no additional database tables were required.

Day 4 implementation and planned manual testing were completed within the defined development scope.

The final documentation and GitHub synchronization are being completed before proceeding to Day 5.

The next development stage will focus on Firebase Firestore integration and external data processing through the ETL pipeline.
# Day 5 – Firebase Firestore Integration and External ETL Pipeline

**Development dates:** December 6–7, 2026

## 1. Objectives

The main objective of Day 5 was to integrate Firebase Firestore as the complementary NoSQL database for SafeStride and implement an external ETL pipeline using Python and Pandas.

I focused on integrating public educational resources, processing external datasets, implementing data quality controls and demonstrating how relational and non-relational databases can operate within the same application.

I also maintained the existing PostgreSQL database structure, authentication system, emergency contact management and Demonstration Mode SOS functionality.

## 2. Firebase Project Configuration

I created a Firebase project for SafeStride and configured Cloud Firestore.

| Configuration | Selected Option |
|---|---|
| Project name | SafeStride |
| Project ID | safestride-5b57f |
| Firebase plan | Spark |
| Database technology | Cloud Firestore |
| Database edition | Standard |
| Database location | Frankfurt, Europe |
| Database identifier | Default |
| Initial security mode | Production |
| Authentication provider | Supabase Authentication |
| Backend integration | Firebase Admin SDK |

I maintained Supabase as the application's authentication provider instead of introducing a second authentication system through Firebase.

## 3. Polyglot Persistence Architecture

I implemented a polyglot persistence architecture in which PostgreSQL and Firebase Firestore perform different functions within SafeStride.

| Database | Data Managed |
|---|---|
| PostgreSQL | User profiles, emergency contacts, SOS events, simulated notifications, synthetic PCOS records, GBV statistics and operational monitoring records |
| Firebase Firestore | Public educational articles, self-defence resources, PCOS educational information, GBV support resources and helplines |
| Supabase Authentication | User credentials, authentication sessions and account management |

Private user information remains in PostgreSQL, while public reference information is managed through Firestore.

This approach demonstrates how relational and document-oriented databases can complement each other.

## 4. Firestore Database Design

I approved five Firestore collections.

| Collection | Purpose |
|---|---|
| awareness_articles | Women's safety and educational awareness articles |
| self_defence_resources | Personal safety and self-defence educational resources |
| pcos_resources | PCOS educational and health information |
| gbv_support_resources | Information about gender-based violence support services |
| helplines | Public telephone numbers and support service information |

The approved document design contains 87 required and optional field definitions across the five collection schemas.

Common document fields include:

- title
- summary
- content
- category
- source_name
- source_url
- language
- tags
- verification_status
- is_published
- is_synthetic
- created_at
- updated_at
- last_verified_at

Additional collection-specific fields were introduced according to the purpose of each collection.

Unlike PostgreSQL, Firestore does not enforce a fixed relational table structure. Therefore, application-level validation was introduced to maintain consistent document structures and data quality.

## 5. Firestore Security and Access Control

I configured Firestore to deny direct client-side database access.

The following security rules were applied:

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

The application accesses Firestore through the Node.js backend using the Firebase Admin SDK.

I created a dedicated service account called SafeStride API Reader and assigned it the Cloud Datastore Viewer role.

This follows the principle of least privilege because the application requires document retrieval rather than unrestricted database administration.

The service account credentials were configured through Google AI Studio Secrets rather than being placed directly in the application source code.

Firebase Admin SDK access is controlled through Google Cloud IAM permissions and is not governed by the client-side Firestore security rules.

## 6. Firestore Backend Integration

Google AI Studio generated the backend integration required to retrieve Firestore documents.

The main implementation files include:

| File | Purpose |
|---|---|
| src/server/lib/firebaseAdmin.ts | Firebase Admin SDK configuration |
| src/server/lib/firestoreValidation.ts | Firestore document validation |
| src/server/routes/resources.ts | Educational resource API endpoints |
| src/hooks/useVerifiedResources.ts | Frontend resource retrieval |
| FIRESTORE_DESIGN.md | Firestore database documentation |
| firestore.indexes.json | Composite index configuration |
| firebase.json | Firebase deployment configuration |
| tests/day5Firestore.test.ts | Automated Firestore-related tests |

The following API endpoints were introduced:

| HTTP Method | Endpoint |
|---|---|
| GET | /api/resources/awareness |
| GET | /api/resources/self-defence |
| GET | /api/resources/pcos |
| GET | /api/resources/gbv-support |
| GET | /api/resources/helplines |

The endpoints require valid Supabase authentication before retrieving Firestore resources.

The backend supports category filtering, language filtering and document pagination.

## 7. Resource Publication and Validation

I established publication controls to prevent fictional, unverified or incomplete resources from being presented as approved public information.

Documents must satisfy the following publication conditions:

| Field | Required Value |
|---|---|
| is_published | true |
| is_synthetic | false |
| verification_status | verified |

The backend also validates source URLs, required document fields and verification timestamps.

Technical validation does not independently establish whether educational or medical information is factually correct. Human source review remains necessary.

I created an unpublished fictional awareness document to test the exclusion of demonstration resources from the live resource catalogue.

The fictional document was retained for testing and was not published.

## 8. Firestore Index Implementation

Google AI Studio generated 20 composite indexes across the five approved collections.

Each collection received four composite indexes supporting:

- Publication and verification filtering.
- Category filtering.
- Language filtering.
- Combined category and language filtering.

The indexes also support ordering by verification date.

I installed the Firebase CLI locally, authenticated my Firebase account and deployed the index configuration using:

```bash
firebase deploy --only firestore:indexes --project safestride-5b57f
```

All 20 indexes were reported as successfully enabled.

| Collection | Composite Indexes |
|---|---:|
| awareness_articles | 4 |
| self_defence_resources | 4 |
| pcos_resources | 4 |
| gbv_support_resources | 4 |
| helplines | 4 |
| **Total** | **20** |

## 9. External Dataset Identification

I identified external datasets relevant to gender-based violence and women's health.

| Source | Dataset | Intended Purpose |
|---|---|---|
| World Bank Gender Data Portal | Violence-related statistical indicators | GBV statistical analysis |
| UNODC Data Portal | Violent and sexual crime statistics | Recorded crime analysis |
| Published PCOS research | Supplementary clinical data | Aggregate health research reference |
| Public PCOS dataset | PCOS data without infertility | Potential clinical data analysis |
| Official health and support organizations | Educational resources and helplines | Firestore resource catalogue |

I reviewed dataset structures, source information, measurement units, missing values, potential privacy risks and reuse requirements before approving database imports.

The availability of a dataset online was not treated as automatic permission to redistribute or publish its contents.

## 10. Python ETL Pipeline Implementation

I implemented an external ETL pipeline using Python, Pandas and Openpyxl.

The pipeline supports CSV, JSON and Excel data formats.

The main ETL components include:

| Component | Purpose |
|---|---|
| extract.py | Extracts external data |
| transform.py | Standardizes and transforms data |
| validate.py | Applies data quality and integrity checks |
| models.py | Defines ETL data structures |
| report.py | Generates processing and validation reports |
| cli.py | Provides command-line execution |
| load_plan.py | Prepares controlled PostgreSQL loading plans |
| controlled_firestore_loader.py | Prepares controlled Firestore resource loading |
| adapters/ | Contains dataset-specific processing logic |
| tests/ | Contains automated ETL tests |

Separate adapters were introduced for World Bank statistics, UNODC statistics, individual PCOS data, supplementary PCOS research data and Firestore educational resources.

## 11. ETL Architecture

The implemented ETL workflow separates extraction, transformation, validation, human approval and database loading.

```mermaid
flowchart TD
    A[External Data Sources] --> B[Extract]
    B --> C[Local Raw Data]
    C --> D[Transform and Standardize]
    D --> E[Data Quality Validation]
    E --> F{Human Approval}
    F -->|Not Approved| G[Hold or Exclude]
    F -->|Approved| H[Controlled Loading Plan]
    H --> I[(PostgreSQL)]
    H --> J[(Firestore)]
    I --> K[SQL Analysis]
    J --> L[Educational Resources]
    K --> M[SafeStride Application]
    L --> M
    E --> N[ETL Reports]
    H --> N
```

The ETL pipeline does not automatically publish every extracted record.

Data must satisfy structural validation, source verification, relevance, privacy and reuse requirements before loading.

## 12. Local Development Environment

I configured the local Python environment and installed the required data processing libraries.

| Component | Version |
|---|---|
| Python | 3.15.0 |
| Pandas | 3.0.6 |
| Openpyxl | 3.1.5 |

I organized external datasets and generated reports into separate directories.

The Git ignore configuration was updated to exclude raw datasets, processed datasets, temporary ETL outputs, generated reports and Python cache files.

This reduced the risk of accidentally publishing sensitive information, unauthorized datasets or unnecessary generated files to GitHub.

## 13. Initial ETL Data Processing

I conducted local dry-run processing of three external datasets.

| Dataset | Extracted Records |
|---|---:|
| World Bank violence statistics | 45,143 |
| UNODC violent and sexual crime statistics | 34,974 |
| Supplementary PCOS clinical data | 15 |
| **Total** | **80,132** |

The initial ETL implementation identified several weaknesses involving measurement-unit standardization, statistical classification, dataset eligibility and record-count reporting.

Rather than importing the data immediately, I reviewed the processing reports and requested corrective improvements.

No database records were inserted during the initial dry runs.

## 14. Human Review and ETL Corrections

The following improvements were introduced after reviewing the initial ETL results:

- Explicit measurement-unit mappings.
- Preservation of original demographic categories.
- Separation of female and male population denominators.
- Distinction between recorded crime statistics and survey-based prevalence estimates.
- Configurable statistical indicator approval lists.
- Detection of overlapping statistical categories.
- Improved handling of unsupported measurement units.
- Separation of data quality rejection from policy exclusion.
- Preservation of original source information.
- Improved Excel worksheet and row-level traceability.
- Removal of formatting tags from supplementary dataset headers.
- Controlled database loading plans.
- Database schema compatibility checks.
- Improved ETL record-count reconciliation.
- Privacy restrictions for individual clinical data.
- Small-cell suppression for sensitive aggregate health statistics.

These corrections reduced the risk of loading misleading, incompatible or unauthorized information.

## 15. Final General ETL Dry-Run Results

Following the corrective implementation, the three external datasets were processed again in dry-run mode.

| Metric | World Bank | UNODC | PCOS Supplementary |
|---|---:|---:|---:|
| Records extracted | 45,143 | 34,974 | 15 |
| Structurally valid | 40,206 | 0 | 15 |
| Data quality rejections | 52 | 0 | 0 |
| Awaiting human review | 40,206 | 34,974 | 0 |
| Policy exclusions | 4,885 | 0 | 15 |
| Prepared for loading | 0 | 0 | 0 |
| Records loaded | 0 | 0 | 0 |
| Processing duration | 2,356 ms | 13,084 ms | 14 ms |

The total processing duration was 15,454 milliseconds.

The record categories are not all mutually exclusive. For example, a structurally valid record can also be awaiting human approval.

The absence of approved UNODC records does not mean that all UNODC records were inaccurate. The records were held because their statistical classifications required additional approval.

Similarly, the supplementary PCOS records were excluded from database loading because they were designated as research reference material.

## 16. World Bank Controlled Statistical Import

I selected two World Bank indicators relevant to intimate partner violence against women.

| Indicator Code | Description |
|---|---|
| SG.VAW.1549.ME.ZS | Intimate partner violence experienced during the previous 12 months among ever-partnered women aged 15–49 |
| SG.VAW.1549.LT.ME.ZS | Lifetime intimate partner violence among ever-partnered women aged 15–49 |

I reviewed the indicator metadata, measurement units, source information and licensing information before preparing controlled PostgreSQL imports.

The selected observations were processed in two separate batches.

| Import Batch | Selected Records | Loaded Records | Rejected Records |
|---|---:|---:|---:|
| Previous 12 months | 163 | 163 | 0 |
| Lifetime prevalence | 162 | 162 | 0 |
| **Total** | **325** | **325** | **0** |

Both imports were reported as successful following execution in Supabase.

The selected batch loading success rate was 100%.

This percentage applies only to the 325 approved observations and does not represent the percentage of all extracted World Bank records imported into PostgreSQL.

## 17. Relational Data Integration

The World Bank statistical import used the existing relational database structure.

| Table | Function |
|---|---|
| verified_sources | Stores source and verification information |
| gbv_indicators | Stores statistical indicator definitions |
| etl_logs | Stores controlled import monitoring information |
| gbv_statistics | Stores individual statistical observations |

The import process resolved the relevant foreign key relationships before inserting statistical observations.

This demonstrated how normalized relational tables support external statistical data integration and source traceability.

No additional PostgreSQL application tables were required.

The existing 12-table database architecture was preserved.

## 18. UNODC Dataset Review

I extracted and reviewed 34,974 observations from the UNODC violent and sexual crime dataset.

The dataset contains information relating to:

- Countries and geographical regions.
- Statistical indicators.
- Crime categories.
- Victim sex.
- Age categories.
- Reporting years.
- Measurement units.
- Recorded statistical values.
- Reporting sources.

I identified the need to distinguish recorded offences from recorded victims and administrative crime statistics from survey-based violence prevalence estimates.

I also reviewed the accompanying UNODC metadata documentation.

However, explicit reuse permission and final statistical category approval were not established sufficiently for database publication.

Therefore, the UNODC dataset was retained for local academic review and was not imported into PostgreSQL.

## 19. PCOS Dataset Review and Privacy

I identified two different types of PCOS data.

The first dataset contains supplementary aggregate clinical research information.

The second dataset contains individual-level clinical observations.

The supplementary dataset contains 15 research summary records and was successfully processed locally.

It was retained as research reference material rather than being imported into the application's personal health tables.

The individual-level dataset was not approved for processing or database loading because its provenance, reuse permissions and privacy requirements required further verification.

I maintained the distinction between external clinical research information and fictional personal PCOS symptom records used within SafeStride.

No individual clinical records were uploaded to Firestore or PostgreSQL during Day 5.

## 20. Firestore Educational Resource Preparation

I prepared five candidate educational resources from official organizations.

| Collection | Proposed Source |
|---|---|
| awareness_articles | World Health Organization |
| self_defence_resources | World Health Organization |
| pcos_resources | National Health Service |
| gbv_support_resources | United Kingdom Government |
| helplines | Hilfetelefon Gewalt gegen Frauen |

Google AI Studio generated JSON resource files and a controlled Firestore loading mechanism.

The candidate resources were initially classified as unpublished and unverified.

The reported batch validation results were:

| Metric | Result |
|---|---:|
| Candidate documents | 5 |
| Structurally valid documents | 5 |
| Automatically approved documents | 0 |
| Documents blocked pending approval | 5 |
| Documents automatically loaded | 0 |

This demonstrated the separation between technical document validation and human publication approval.

## 21. Live Firestore Resource Publication

I manually created one public helpline document in Firebase Firestore to demonstrate live document storage and retrieval.

| Attribute | Value |
|---|---|
| Collection | helplines |
| Title | Hilfetelefon – Violence against Women |
| Country | Germany |
| Telephone number | 116 016 |
| Category | national_hotline |
| Language | English |
| Publication status | Published |
| Verification status | Marked as verified |
| Synthetic classification | False |

Official source:

https://www.hilfetelefon.de/en.html

I entered the approved document fields directly through the Firebase console.

The document was manually published rather than inserted through the automated Firestore ETL loader.

I then opened the SafeStride application, authenticated using an existing test account and navigated to the GBV Support page.

The helpline appeared successfully within the application.

This confirmed live document retrieval from Firestore through the application backend.

The remaining four candidate resources were not published.

## 22. Application and Database Testing

I conducted practical application testing and reviewed automated testing results reported by Google AI Studio.

| Test | Result |
|---|---|
| Firebase Admin SDK initialization | Passed |
| Live Firestore connectivity | Passed |
| Composite index deployment | 20 indexes enabled |
| Awareness page resource retrieval | Passed |
| Self-defence page loading | Passed |
| PCOS page loading | Passed |
| GBV Support page loading | Passed |
| Unpublished fictional resource exclusion | Passed |
| Live published helpline retrieval | Passed |
| First World Bank controlled import | 163 records loaded |
| Second World Bank controlled import | 162 records loaded |
| Python ETL automated tests | 12/12 passed, AI-reported |
| Firestore automated tests | 10/10 passed, AI-reported |
| TypeScript compilation | Passed, AI-reported |
| Application build | Passed, AI-reported |

The final automated test counts were reported by Google AI Studio and should not be confused with independently conducted manual application tests.

The live helpline retrieval and controlled PostgreSQL imports were confirmed through practical user testing.

## 23. AI-Assisted Development Activities

I used Google AI Studio to implement and improve the Firestore integration and external ETL pipeline.

| Prompt | Activity | Reported Execution Time |
|---|---|---:|
| Prompt 13 | Firestore backend integration and resource retrieval | 328 seconds |
| Prompt 14 | Firestore security, validation, pagination and index corrections | 217 seconds |
| Prompt 15 | Python ETL pipeline implementation | 224 seconds |
| Prompt 16 | Intermediate ETL development activity | Not confirmed |
| Prompt 17 | ETL classification, privacy and reporting corrections | 324 seconds |
| Prompt 18 | Final ETL corrections and controlled PostgreSQL loading preparation | 248 seconds |
| Prompt 19 | Controlled Firestore resource preparation | 272 seconds |
| **Recorded total** | **Six prompts with confirmed durations** | **1,613 seconds** |

The recorded AI execution time for Day 5 was 26 minutes and 53 seconds, excluding the unconfirmed execution time of Prompt 16.

The cumulative recorded execution time across Days 1–5 was 3,476 seconds, equivalent to 57 minutes and 56 seconds.

These figures exclude manual development, dataset research, database configuration, human review and documentation time.

Actual input tokens, output tokens and financial expenditure were not available.

Therefore, I cannot use execution duration alone to calculate actual token savings or API cost reductions.

## 24. AI Output Evaluation and Human Intervention

I evaluated the generated outputs throughout Day 5 instead of accepting every AI-generated implementation without review.

| Identified Weakness | Human Intervention |
|---|---|
| Incomplete Firestore access controls | Requested least-privilege access and server-side validation |
| Incomplete index configuration | Requested composite indexes for supported queries |
| Pagination limitations | Requested improved cursor validation and continuation |
| Unsupported statistical measurement units | Requested explicit measurement-unit mappings |
| Broad statistical classifications | Requested exact indicator approval lists |
| Potentially misleading UNODC aggregation | Requested demographic and reporting-source separation |
| Sensitive clinical data risks | Requested provenance, reuse and privacy restrictions |
| Inconsistent ETL rejection reporting | Requested separate quality, policy and approval classifications |
| Unsafe automatic database loading | Requested controlled loading plans and human approval |
| Unverified educational resources | Retained unpublished status until manual review |

I used the AI-generated outputs as development assistance while retaining responsibility for approving database changes and publication decisions.

## 25. Challenges Encountered

### Challenge 1: Firebase Authentication and Authorization

Supabase Authentication does not automatically authorize access through Firebase client security rules.

**Resolution:** I maintained Supabase Authentication and implemented authenticated backend resource retrieval using the Firebase Admin SDK and restricted IAM permissions.

### Challenge 2: Firebase CLI Execution

Windows PowerShell restrictions affected the execution of certain npm commands.

**Resolution:** I used the corresponding Windows command executables to install and operate the Firebase CLI without changing the system-wide execution policy.

### Challenge 3: Inconsistent Statistical Measurement Units

The initial ETL pipeline rejected many potentially valid statistical observations because their measurement units were not supported.

**Resolution:** I requested explicit measurement-unit mappings and separated unsupported but potentially valid records from genuine data quality failures.

### Challenge 4: Statistical Relevance and Classification

Not every record within the external datasets was directly relevant to the SafeStride project.

**Resolution:** I introduced configurable approval lists and selected two World Bank indicators for controlled database loading.

### Challenge 5: Dataset Licensing and Privacy

The UNODC and individual PCOS datasets required additional review before database publication.

**Resolution:** I deferred their database imports rather than assuming that public availability established reuse permission.

### Challenge 6: Firestore Publication Complexity

The automated Firestore loader required additional approval and safety controls.

**Resolution:** I manually published one helpline document to demonstrate live Firestore functionality while retaining the automated loader for further development.

### Challenge 7: Development Time

Day 5 required substantial time because of database configuration, dataset research, repeated ETL corrections and human verification.

**Resolution:** I limited the final implementation to the approved statistical imports and one live Firestore resource rather than expanding the project scope further.

## 26. Privacy and Security

The following security and privacy measures were maintained or introduced:

- Supabase-based user authentication.
- PostgreSQL Row-Level Security.
- Restricted Firestore client access.
- Read-only Firebase backend service account.
- Environment-based credential configuration.
- Separation of private and public information.
- Human approval before external data publication.
- Exclusion of fictional resources from the live catalogue.
- Restricted handling of individual clinical datasets.
- Small-cell suppression for sensitive aggregate health statistics.
- Git ignore protection for raw datasets and generated outputs.
- Continued Demonstration Mode restrictions for SOS functionality.

No new PostgreSQL application tables or additional Row-Level Security policies were introduced during Day 5.

Comprehensive security testing remains scheduled for Day 7.

## 27. Day 5 Learning Outcomes

Day 5 provided practical experience in:

- NoSQL document database design.
- Firestore collections and documents.
- Polyglot persistence.
- Database indexing.
- Cloud database configuration.
- Identity and Access Management.
- Backend database integration.
- Python-based ETL development.
- CSV, JSON and Excel data processing.
- Statistical measurement-unit standardization.
- Data quality assessment.
- Source verification and data provenance.
- Controlled relational database imports.
- Human evaluation of AI-generated code.
- Database privacy and publication controls.
- Live database resource retrieval.

## 28. Day 5 Development Status

| Activity | Status |
|---|---|
| Firebase project configuration | Completed |
| Firestore database configuration | Completed |
| Firestore collection schema design | Completed |
| Firebase Admin SDK integration | Completed |
| Firestore security configuration | Completed |
| Composite index deployment | Completed |
| Python ETL pipeline implementation | Completed |
| External dataset extraction | Completed for three selected datasets |
| Data transformation and validation | Completed within approved scope |
| World Bank statistical imports | Completed |
| Real statistical observations imported | 325 |
| Firestore resource candidate preparation | Completed |
| Live Firestore document publication | Completed for one helpline |
| Live Firestore document retrieval | Completed |
| Automated Firestore loading | Deferred |
| Remaining educational resource publication | Deferred |
| UNODC database import | Deferred |
| Individual PCOS dataset processing | Deferred |
| Gemini AI assistant integration | Pending Day 6 |
| Comprehensive security testing | Pending Day 7 |
| Actual AI token and cost monitoring | Pending |
| Day 5 documentation | In progress |
| GitHub synchronization | Pending |

## 29. Known Limitations and Outstanding Tasks

The following limitations remain:

- Only one real Firestore resource was manually published.
- Four candidate educational resources remain unpublished pending human verification.
- Technical document validation does not independently establish factual accuracy.
- Automated Firestore loading was not executed against the live database.
- The controlled Firestore loader requires further project-target and write-safety improvements.
- The manually published document identifier requires reconciliation with the final resource identity used by the automated loader.
- The UNODC dataset was not imported because statistical classification and reuse approval remain outstanding.
- Individual PCOS clinical data was not processed or imported.
- The supplementary PCOS dataset remains local research reference material.
- The final automated test results were reported by Google AI Studio and were not all independently reproduced.
- The execution time of Prompt 16 remains unconfirmed.
- Exact AI token consumption and API expenditure remain unavailable.
- Comprehensive security and simultaneous concurrency testing remain outstanding.
- SOS functionality remains exclusively in Demonstration Mode.

These limitations were documented rather than presenting the prototype as a fully verified production system.

## 30. Day 5 Outcome

Day 5 successfully established the complementary NoSQL database architecture and external data processing pipeline for SafeStride.

I demonstrated live integration between PostgreSQL, Firebase Firestore, Supabase Authentication and the application backend.

The ETL pipeline processed 80,132 external records during general dry-run testing. Following controlled selection and approval, 325 real World Bank statistical observations were successfully imported into PostgreSQL.

I also deployed 20 Firestore composite indexes and demonstrated the successful retrieval of a manually published public helpline document within the SafeStride application.

The existing relational database architecture was preserved.

Day 5 technical development was completed within the revised prototype scope, with outstanding data publication and security limitations documented for future improvement.

The next development stage will focus on Gemini AI integration, controlled database retrieval, PCOS functionality and AI usage monitoring.
---

# Day 6 – GBV Analytics, PCOS Analysis, Gemini Integration and Secure AI Monitoring

**Development dates:** December 7–8, 2026  
**Development tool:** Google AI Studio  
**Databases:** PostgreSQL via Supabase and Firebase Firestore  
**Development status:** Technical implementation completed within the approved prototype scope

## 1. Objectives

The main objective of Day 6 was to complete the integration of approved external statistical and educational resources, implement GBV analytics and PCOS functionality, connect the Gemini AI assistant and establish a secure framework for evaluating AI-generated outputs and monitoring token expenditure.

I also focused on improving application performance, maintaining database integrity, protecting private information and ensuring that AI-generated responses remain within the educational and demonstration scope of SafeStride.

## 2. AI-Assisted Development Activities

I continued using Google AI Studio to implement application functionality through structured development prompts.

Rather than accepting the initial outputs without evaluation, I reviewed the generated implementation, identified technical weaknesses and submitted targeted corrective instructions.

| Prompt | Development Activity | Execution Time |
|---|---|---:|
| Prompt 19 – Follow-up A | Educational resource preparation and publication corrections | 68 seconds |
| Prompt 19 – Follow-up B | Final educational resource corrections | 35 seconds |
| Prompt 20 – Part A | GBV analytics and PCOS tracking implementation | 340 seconds |
| Prompt 20 – Part B | Analytics, filtering and aggregation corrections | 361 seconds |
| Prompt 21 – Part A | Gemini integration and grounded AI assistant | 254 seconds |
| Prompt 21 – Part B | Retrieval relevance, safety and response corrections | 229 seconds |
| Prompt 22 | AI evaluation, monitoring and token optimization | 459 seconds |
| Prompt 23 – Part A | Monitoring security, evaluation and performance corrections | 484 seconds |
| Prompt 23 – Part B | Restricted database persistence and evaluation integrity | 247 seconds |
| Prompt 23 – Part C | TLS certificate normalization and sanitized error classification | 227 seconds |
| Prompt 23 – Part D | Cross-platform certificate regression testing | 72 seconds |
| **Total** | **Recorded implementation activities** | **2,776 seconds** |

The total recorded implementation time was 46 minutes and 16 seconds.

Prompt 23 Part A required two execution sessions because the initial implementation was interrupted by a development platform usage limit. The combined execution duration was 484 seconds.

The four parts of Prompt 23 required a combined execution time of 1,030 seconds, equivalent to 17 minutes and 10 seconds.

Separate diagnostic requests, manual database configuration, human review, local testing and documentation time are excluded from the implementation total.

The execution duration of Prompt 16 from Day 5 remains unconfirmed.

## 3. Completion of World Bank Statistical Integration

During Day 5, I successfully imported 325 approved World Bank observations into PostgreSQL.

During Day 6, I expanded the statistical catalogue by selecting eight additional indicators relevant to violence against women.

I reviewed the indicator definitions, measurement units, demographic classifications, reference periods, source metadata and available licensing information before approving controlled database loading.

| Indicator | Day 6 Records Loaded |
|---|---:|
| Lifetime non-partner sexual violence | 139 |
| Non-partner sexual violence during the previous 12 months | 125 |
| Women who never sought help or told anyone | 89 |
| Women who told someone but never sought help | 77 |
| Injury resulting from spousal violence | 101 |
| Lifetime emotional spousal violence | 114 |
| Lifetime physical spousal violence | 118 |
| Lifetime sexual spousal violence | 116 |
| **Total** | **879** |

The additional observations were imported through five controlled loading batches.

The existing 325 observations from Day 5 were retained.

| Statistical Integration Metric | Result |
|---|---:|
| Day 5 observations | 325 |
| Day 6 additional observations | 879 |
| Total imported observations | 1,204 |
| Total approved indicators | 10 |
| Total controlled loading batches | 7 |
| Selected observations rejected during successful imports | 0 |

The final GBV analytics interface confirmed the availability of 1,204 imported observations across ten statistical indicators.

The 100% loading success rate applies only to the selected and approved observations rather than the entire external dataset.

## 4. Statistical Classification and Data Integrity

I maintained the distinction between different statistical populations and reference periods.

The imported indicators include information concerning:

- Ever-partnered women aged 15–49.
- All women aged 15–49.
- Ever-married women aged 15–49.
- Women who experienced physical or sexual violence.
- Women who experienced specific forms of spousal violence.

These indicators do not necessarily share the same statistical denominator.

For example, the percentage of women who experienced violence during their lifetime cannot be directly combined with the percentage who experienced violence during the previous 12 months.

Similarly, help-seeking statistics describe a particular population of women who experienced violence rather than the entire female population.

I therefore maintained separate indicator definitions, population classifications and source references.

The application was designed to preserve missing statistical observations as NULL rather than interpreting missing information as zero.

## 5. UNODC Dataset Review

I reviewed the UNODC dataset containing 34,974 extracted records concerning violent and sexual crime statistics.

The dataset provides information based on recorded crime and administrative reporting systems.

Recorded crime statistics differ from survey-based prevalence estimates because not every incident of violence is reported to authorities.

I also reviewed the general UNODC website reuse conditions.

The available information did not establish sufficient permission for the proposed database publication and redistribution activities.

I therefore decided to retain the dataset for local research reference rather than import it into PostgreSQL.

| Assessment | Result |
|---|---|
| Records extracted | 34,974 |
| Local processing | Completed |
| Statistical classification review | Partially completed |
| Dataset-specific reuse permission | Unconfirmed |
| PostgreSQL import | Deferred |
| Public application publication | Not approved |

This decision prevented the application from presenting recorded crime statistics as directly equivalent to survey-based violence prevalence estimates.

## 6. Individual PCOS Dataset Analysis

I conducted local exploratory analysis of the individual PCOS dataset using Python and Pandas.

The dataset contained 541 observations and 45 original columns.

I removed three unnecessary identifier or empty columns from the analysis copy.

These included:

- Serial number.
- Patient file number.
- Unnamed empty column.

The original dataset was not modified.

### 6.1 Dataset Characteristics

| Metric | Result |
|---|---:|
| Original observations | 541 |
| Original columns | 45 |
| Columns retained for analysis | 42 |
| PCOS observations | 177 |
| Non-PCOS observations | 364 |
| Duplicate rows identified | 0 |
| PCOS proportion within dataset | 32.72% |
| Non-PCOS proportion within dataset | 67.28% |

The proportion of PCOS observations represents the composition of the selected dataset and must not be interpreted as the prevalence of PCOS within the general population.

### 6.2 Descriptive Statistical Analysis

I compared selected numerical characteristics between the PCOS and non-PCOS groups.

| Variable | Non-PCOS Mean | PCOS Mean |
|---|---:|---:|
| Age in years | 32.07 | 30.12 |
| Weight in kilograms | 58.01 | 62.99 |
| Pulse rate | 72.96 | 73.83 |
| Systolic blood pressure | 114.62 | 114.75 |
| Recalculated BMI | 23.75 | 25.48 |

The observed differences represent descriptive associations within the dataset.

They do not establish causal relationships or provide sufficient evidence for individual medical diagnosis.

### 6.3 BMI Data Quality Correction

During numerical analysis, I identified that many values within the original BMI column could not be interpreted as valid numerical measurements.

Although the dataset contained relatively few explicitly missing cells, numerical conversion revealed additional data quality problems.

I recalculated BMI using the available height and weight measurements.

The calculation used the following formula:

BMI = Weight in kilograms / Height in metres squared

| BMI Data Quality Metric | Before Correction | After Correction |
|---|---:|---:|
| Usable numerical BMI values | 242 | 541 |
| Unusable numerical BMI values | 299 | 0 |
| Numerical completeness | 44.73% | 100% |

The recalculation was performed within the local analysis environment.

The original BMI measurements were preserved in the source dataset.

The recalculated values improved numerical completeness but do not independently establish the clinical accuracy of the original height and weight measurements.

### 6.4 Symptom and Lifestyle Analysis

I also compared selected symptom and lifestyle characteristics between the two groups.

| Characteristic | Non-PCOS Group | PCOS Group |
|---|---:|---:|
| Weight gain | 22.80% | 68.36% |
| Increased hair growth | 12.91% | 57.06% |
| Skin darkening | 15.38% | 62.15% |
| Hair loss | 39.29% | 57.63% |
| Pimples | 39.01% | 69.49% |
| Fast food consumption | 38.29% | 78.53% |
| Regular exercise | 22.80% | 28.81% |

The fast food comparison excluded one missing observation from the non-PCOS group.

These results demonstrate the potential analytical value of the dataset.

However, they do not establish that any individual symptom or lifestyle characteristic causes PCOS.

### 6.5 Dataset Provenance and Privacy

I reviewed the available dataset references and licensing information.

Although a related Kaggle dataset displayed a Creative Commons Attribution-NonCommercial-ShareAlike 4.0 licence, the exact relationship between the downloaded CSV and the original published dataset was not independently established.

The available information also did not establish sufficient evidence concerning patient consent, clinical data provenance and redistribution permissions.

I therefore retained the individual dataset exclusively for local analysis.

No individual clinical records were uploaded to PostgreSQL, Firebase Firestore, GitHub or Gemini.

## 7. Supplementary PCOS Research Dataset

I reviewed the supplementary clinical research workbook previously processed during Day 5.

The workbook contained 15 rows describing clinical characteristics across two research groups.

| Research Group | Participants |
|---|---:|
| Control group | 29 |
| PCOS group | 24 |
| **Total** | **53** |

Selected published summary measurements included:

| Measurement | Control Group | PCOS Group |
|---|---:|---:|
| Mean age | 38.43 | 39.35 |
| Mean BMI | 35.56 | 36.23 |
| Mean systolic blood pressure | 126.17 | 127.10 |
| Mean diastolic blood pressure | 78.09 | 80.48 |
| Mean heart rate | 71.52 | 80.10 |

Two reported comparisons had nominal p-values below 0.05:

| Variable | Reported p-value |
|---|---:|
| Heart rate | 0.046 |
| Biguanide medication use | 0.048 |

The small sample size, interpretation of reported measurement uncertainty and potential multiple-comparison issues require further research review.

I did not treat these results as clinical recommendations or evidence of causation.

The supplementary dataset remained classified as local research reference material and was not imported into the application databases.

## 8. Completion of Firestore Educational Resource Publication

During Day 5, I manually published one verified German helpline document.

Four additional educational resource candidates remained unpublished pending human review.

During Day 6, I reviewed and approved these four candidates.

| Firestore Collection | Approved Resource Source |
|---|---|
| awareness_articles | World Health Organization |
| self_defence_resources | World Health Organization |
| pcos_resources | National Health Service |
| gbv_support_resources | United Kingdom Government |

The educational resources cover violence awareness, personal safety planning, PCOS information and access to support services.

I maintained the publication requirements established during Day 5.

Approved documents were required to be verified, published and non-synthetic.

The source review was conducted within the academic prototype scope and does not constitute professional clinical or legal certification.

## 9. Controlled Firestore Loading

I conducted a controlled loading-plan dry run before publishing the four approved documents.

| Loading Plan Metric | Result |
|---|---:|
| Candidate documents read | 5 |
| Approved documents selected | 4 |
| Documents excluded from this loading plan | 1 |
| Documents loaded during dry run | 0 |
| Dry-run duration | 95 ms |

The previously published helpline was excluded from the new loading operation.

During review, I identified that the generic Python Firestore loader required additional project-target verification and stronger write-safety controls.

Rather than executing the existing loader directly, I used a controlled one-time Node.js loading procedure.

The procedure verified the intended Firebase project, checked the temporary writer identity, confirmed the expected number of approved documents and checked whether the target documents already existed.

The documents were created through a single atomic Firestore batch.

The loading procedure used create operations rather than unrestricted overwrite operations.

| Live Loading Metric | Result |
|---|---:|
| Approved documents selected | 4 |
| Documents successfully created | 4 |
| Existing documents overwritten | 0 |
| Documents rejected during live loading | 0 |
| Previously published helplines retained | 1 |
| Total published public resources | 5 |

The successful batch demonstrated controlled publication into the NoSQL database.

However, it did not establish that the generic Python live loader was ready for unrestricted production use.

## 10. Firestore Writer Identity and ETL Auditing

I created a temporary Firestore writer service account specifically for the controlled publication activity.

The account received the Cloud Datastore User role.

This role permitted the required database writes but also included permissions beyond the specific create operations required for the batch.

I therefore limited the use of this identity to the controlled loading activity.

After successful publication, I revoked the temporary service account key, removed the downloaded local credential file and disabled the writer service account.

The existing read-only SafeStride API Reader account remained unchanged.

I also recorded the controlled Firestore publication in the PostgreSQL etl_logs table.

| ETL Audit Attribute | Recorded Result |
|---|---|
| Pipeline | firestore_educational_catalog_controlled_load |
| Records read | 4 |
| Valid records | 4 |
| Records loaded | 4 |
| Rejected records | 0 |
| Execution status | Success |
| Recorded duration | 854,354 ms |

The audit record was entered retrospectively.

The recorded duration represents an estimated overall preparation and troubleshooting interval rather than the isolated execution time of the Firestore batch.

An initial audit insertion was rejected because the required processing duration was missing. I corrected the audit values before successfully inserting the record.

This demonstrated the importance of ETL integrity constraints and complete operational metadata.

## 11. GBV Analytics Implementation

I submitted Prompt 20 to implement an interactive GBV statistical analytics interface.

The application retrieves approved statistical observations from PostgreSQL and presents them through summary cards, statistical tables and charts.

The implemented functionality includes:

- Statistical indicator selection.
- Country and geographical filtering.
- Reporting-year selection.
- Year-range filtering.
- Comparison between selected geographical areas.
- Statistical observation summaries.
- Source attribution.
- Pagination.
- Missing-value handling.
- Single-observation chart markers.
- Filter reset functionality.

The backend retrieves statistical information in bounded batches to avoid incorrectly limiting the summary to the first 1,000 observations.

The analytics interface maintains the distinction between different statistical populations and measurement categories.

### 11.1 Human Evaluation and Corrections

During initial testing, I identified weaknesses involving indicator-specific filtering, source selection, chart rendering and filter-state management.

I requested corrections through Prompt 20 Part B.

The corrective implementation introduced:

- Indicator-specific filter dimensions.
- Removal of incompatible filter selections.
- Correct source filtering.
- Improved comparison functionality.
- Clearer single-observation chart markers.
- Consistent reset behaviour.
- Improved handling of missing observations.

The final interface displayed the expected 1,204 imported observations across ten indicators.

## 12. PCOS Tracking and Analytics Implementation

I connected the existing PCOS health interface to the PostgreSQL pcos_logs table.

The implemented functionality supports the creation, retrieval and deletion of synthetic PCOS symptom records.

The application includes four analytical visualizations:

| Visualization | Purpose |
|---|---|
| Symptom frequency | Displays the frequency of selected symptoms |
| Pain and fatigue trends | Displays changes in recorded pain and fatigue |
| Cycle-related observations | Displays recorded menstrual cycle information |
| Symptom severity | Summarizes reported symptom severity |

The application also supports date-range filtering and summary statistics.

During testing, I identified that chart calculations needed to consider all matching records rather than only the records displayed within the paginated table.

I requested corrective changes to ensure that summary calculations and chart aggregation use the complete matching dataset within the implemented processing limits.

The application also validates date ranges and preserves missing measurements as NULL.

All PCOS tracking functionality remains restricted to synthetic prototype records.

The application does not diagnose PCOS, prescribe medication or provide individualized clinical treatment recommendations.

## 13. Gemini AI Assistant Integration

I submitted Prompt 21 to connect the SafeStride AI assistant to the Gemini API.

The implementation uses the Node.js backend to communicate with Gemini rather than exposing the API key through the frontend.

The API credential was configured through Google AI Studio Secrets.

The assistant was designed to support educational questions concerning:

- Women's safety.
- Gender-based violence.
- Support organizations.
- PCOS awareness.
- Personal safety information.
- Application navigation.

The backend requires an authenticated user session before processing assistant requests.

The AI assistant combines deterministic response mechanisms with grounded Gemini-generated responses.

## 14. Retrieval-Augmented Generation

I implemented a retrieval-augmented generation approach using the approved Firestore educational resources.

The assistant retrieves relevant educational documents before generating responses.

The retrieval mechanism excludes unpublished, unverified, synthetic and demonstration documents.

The implementation does not require a separate vector database.

Instead, it uses controlled document retrieval and relevance selection from the existing Firestore collections.

```mermaid
flowchart TD
    A[Authenticated User Question] --> B[Input Validation]
    B --> C[PII Redaction]
    C --> D[Safety and Intent Classification]
    D --> E{Deterministic Response Required?}
    E -->|Yes| F[Controlled Safety or Navigation Response]
    E -->|No| G[Retrieve Approved Firestore Resources]
    G --> H{Sufficient Relevant Information?}
    H -->|No| I[Safe Insufficient-Information Response]
    H -->|Yes| J[Construct Bounded Gemini Request]
    J --> K[Gemini API]
    K --> L[Output Safety and Citation Validation]
    L --> M[Final Response]
    F --> M
    I --> M
    M --> N[AI Evaluation]
    N --> O[Token and Performance Monitoring]
    O --> P[Restricted PostgreSQL Monitoring RPC]
```

This architecture allows SafeStride to use both database technologies within its AI assistant workflow.

Firestore provides approved educational context, while PostgreSQL stores structured operational monitoring and evaluation information.

## 15. AI Safety and Deterministic Response Mechanisms

I introduced deterministic response mechanisms for requests that do not require generative AI.

These include emergency guidance, medical diagnosis requests, application navigation, certain support-directory questions and detected prompt-injection attempts.

The deterministic approach reduces unnecessary Gemini API calls and provides more predictable responses for sensitive situations.

The implemented safeguards include:

- Authentication requirements.
- Input-length restrictions.
- Personally identifiable information redaction.
- Prompt-injection resistance.
- Country-specific emergency guidance.
- Medical diagnosis and prescription restrictions.
- Citation validation.
- Output safety checks.
- Explicit medical disclaimers.
- Demonstration Mode SOS disclosures.
- Safe fallback responses.

The application does not claim that emergency services have been contacted.

Emergency guidance is informational and does not replace direct communication with emergency services.

## 16. Human Evaluation of Initial Gemini Responses

During initial testing, I identified several weaknesses in the AI assistant.

Some responses included educational references that were not sufficiently relevant to the user's question.

For example, PCOS questions occasionally retrieved unrelated violence-awareness information.

Country-specific support requests could also include references from an unrelated country.

I requested corrective changes through Prompt 21 Part B.

The corrective implementation improved:

- Semantic relevance classification.
- PCOS-specific document retrieval.
- Country-specific support information.
- Separation of navigation and educational requests.
- Deterministic medical refusals.
- Prompt-injection response handling.
- Preservation of available token metadata during failures.

Following these corrections, PCOS questions retrieved the relevant NHS resource without unrelated WHO violence references.

Germany-specific support requests also returned the relevant German support information.

The testing provided evidence of improved retrieval relevance within the selected scenarios.

It did not establish comprehensive accuracy across all possible user questions.

## 17. AI Agentic Output Evaluation Framework

I submitted Prompt 22 to implement a structured AI evaluation and monitoring framework.

The initial evaluation framework was subsequently strengthened through Prompt 23.

The final framework supports 11 evaluation dimensions.

The evaluation process assesses relevant aspects of response quality, including safety, relevance, grounding, clarity, citation handling and compliance with application restrictions.

The framework distinguishes between:

- Passed criteria.
- Failed criteria.
- Criteria that were not assessed.
- Criteria requiring human review.

I introduced mandatory safety requirements to prevent an otherwise high evaluation score from concealing a serious safety failure.

Where a mandatory safety criterion fails, the overall score is capped at a maximum of 2 out of 5.

Human clinical accuracy is recorded as not assessed until genuine qualified human review has been completed.

Automated evaluation scores are therefore not presented as professional clinical certification.

## 18. AI Monitoring Dashboard

I implemented an AI monitoring dashboard to display structured performance and evaluation information.

The dashboard supports:

- Total assistant requests.
- Gemini-generated responses.
- Deterministic responses.
- Gemini API calls avoided.
- Request success rates.
- Input tokens.
- Output tokens.
- Thinking tokens.
- Reconciled token totals.
- Response latency.
- Estimated API costs where verified pricing is available.
- Evaluation scores.
- Safety intervention information.
- Response mechanisms.
- Synthetic evaluation results.

Monitoring records distinguish the topic selected by the user from the actual domain detected in the question.

For example, a PCOS question submitted under the Safety Guidance category is classified according to its detected PCOS content rather than relying exclusively on the selected interface category.

This improves the reliability of monitoring statistics without requiring the storage of raw user questions.

## 19. Token Usage Minimization

I implemented several strategies to reduce unnecessary Gemini API usage.

| Optimization Strategy | Implementation |
|---|---|
| Deterministic routing | Avoids Gemini calls for suitable controlled responses |
| Relevant-source retrieval | Limits unnecessary educational context |
| Input-length restriction | Prevents excessively long requests |
| Conversation-history limits | Reduces repeated context |
| Output-token restriction | Limits maximum generation length |
| Duplicate-request prevention | Blocks rapid repeated submissions |
| Safe fallback responses | Avoids unnecessary automatic retries |
| Synthetic benchmarking | Allows evaluation without paid Gemini calls |
| PII redaction | Removes unnecessary personal information |

The maximum configured output-token limit was reduced from 900 to 700.

This represents a configuration reduction of approximately 22.22%.

The maximum retained conversation-history text was reduced from 3,600 to 1,280 characters.

This represents a configuration reduction of approximately 64.44%.

These percentages describe changes to configuration limits rather than independently measured reductions in actual token expenditure.

## 20. Actual Gemini Token Monitoring

Unlike the earlier development stages, Day 6 introduced the collection of actual Gemini response usage metadata.

One observed Gemini request returned the following measurements:

| Token Category | Recorded Tokens |
|---|---:|
| Input tokens | 626 |
| Output tokens | 20 |
| Thinking tokens | 680 |
| **Total tokens** | **1,326** |

The recorded thinking tokens represented approximately 51.28% of the total token usage.

The relatively low output-token count indicated a potential response truncation problem.

I requested corrective changes to detect truncated or incomplete Gemini responses.

The revised implementation preserves available token measurements, applies the required safety restrictions and provides a deterministic fallback without automatically repeating the Gemini request.

This prevents an unsuccessful generation from being incorrectly recorded as having consumed zero tokens.

## 21. API Cost Monitoring Limitations

The AI monitoring implementation supports estimated financial expenditure using model-specific pricing information.

However, verified pricing information for the configured Gemini model was not available during Day 6.

The application therefore distinguishes unavailable pricing from a genuine zero-cost deterministic response.

Missing financial information is preserved as NULL rather than being represented as zero.

No monetary savings are claimed because a verified pricing schedule and equivalent all-Gemini comparison baseline were unavailable.

Development prompt execution duration is also not treated as a direct measurement of token consumption or financial expenditure.

## 22. PostgreSQL Monitoring Migration

The original PostgreSQL database contained 12 application tables and 129 attributes.

During Day 6, I extended the existing ai_usage and ai_evaluations tables to support more detailed monitoring information.

An initial migration was generated as:

`database/migrations/002_day6_ai_monitoring_and_rls.sql`

Following human evaluation, I identified that the proposed monitoring approach relied on a more privileged database access mechanism than was necessary.

I requested a restricted implementation through Prompt 23.

The replacement migration was generated as:

`database/migrations/003_day6_restricted_monitoring_persistence.sql`

Migration 002 was superseded and was not executed against the live database.

I manually reviewed and executed Migration 003 through the Supabase SQL Editor on December 8, 2026.

The migration was successfully executed.

## 23. Updated Relational Database Structure

Migration 003 introduced 19 additional attributes.

| Table | Previous Attributes | New Attributes | Updated Total |
|---|---:|---:|---:|
| ai_usage | 17 | 12 | 29 |
| ai_evaluations | 12 | 7 | 19 |
| Remaining ten tables | 100 | 0 | 100 |
| **Total** | **129** | **19** | **148** |

The updated database structure was verified through SQL queries.

| Database Component | Day 5 | Day 6 |
|---|---:|---:|
| Application tables | 12 | 12 |
| Database attributes | 129 | 148 |
| Database relationships | 12 | 12 |
| Tables protected by Row-Level Security | 12 | 12 |

No additional application tables or foreign-key relationships were required.

The new attributes support request identification, response classification, safety monitoring, citation information, pricing status and detailed evaluation results.

The complete attribute definitions are maintained in DATA_DICTIONARY.md.

## 24. Structured Evaluation Storage

I introduced structured JSONB evaluation results within the ai_evaluations table.

The JSONB structure preserves the evaluation dimensions, assessment methods, statuses and scores associated with an AI response.

Database validation restricts the permitted structure and prevents arbitrary free-text information from being stored within the evaluation results.

The implementation also preserves the distinction between assessed and unassessed dimensions.

Historical evaluation records that do not contain the new detailed information are not automatically reconstructed as successful assessments.

This is a controlled database design decision that preserves an evaluation snapshot without introducing additional application tables.

The implications for database normalization are documented separately in DATABASE_NORMALIZATION.md.

## 25. Restricted PostgreSQL Monitoring Architecture

I implemented a least-privilege database access mechanism for AI monitoring.

The implementation uses two database roles.

| Database Role | Responsibility |
|---|---|
| safestride_ai_monitor_writer | Restricted NOLOGIN role with monitoring function execution permission |
| safestride_ai_monitor_login | Restricted login role used by the backend |

The login role inherits the required writer-role permissions.

It does not require unrestricted administrative access or the Supabase service role credential.

The backend uses a parameterized PostgreSQL function to record AI usage and evaluation information.

| Database Function | Responsibility |
|---|---|
| fn_record_ai_usage_and_evaluation | Atomically records usage and evaluation information |
| fn_get_my_ai_monitoring_records | Retrieves monitoring information belonging to the authenticated user |
| fn_is_valid_evaluation_dimensions | Validates structured evaluation information |

The monitoring recording function uses SECURITY DEFINER with a restricted search path and controlled database operations.

The backend login is permitted to execute the recording function but is not permitted to execute the authenticated-user retrieval function.

The retrieval function derives ownership from the authenticated user identity.

## 26. Database Role and Permission Verification

I manually verified the restricted database roles and their permissions through the Supabase SQL Editor.

| Permission or Role Attribute | Verified Result |
|---|---|
| Monitoring writer role can log in | False |
| Monitoring login role can log in | True |
| Monitoring login has writer-role membership | True |
| Superuser privilege | False |
| Database creation privilege | False |
| Role creation privilege | False |
| Replication privilege | False |
| Row-Level Security bypass privilege | False |

I also checked SELECT, INSERT, UPDATE and DELETE permissions across all 12 application tables.

The restricted monitoring login had none of these direct table permissions in the 48 tested combinations.

Function execution permissions were also verified.

| Function | Monitoring Login | Authenticated User | Anonymous User |
|---|---|---|---|
| fn_record_ai_usage_and_evaluation | Allowed | Denied | Denied |
| fn_get_my_ai_monitoring_records | Denied | Allowed | Denied |

These checks demonstrated that the tested permissions followed the intended least-privilege architecture.

They do not constitute an exhaustive audit of every possible database privilege.

## 27. PostgreSQL Connection Configuration

I configured the monitoring backend to communicate with PostgreSQL through the Supabase session pooler.

The connection configuration was stored through Google AI Studio Secrets.

The following server-only environment variables were introduced:

- AI_MONITORING_DATABASE_URL
- AI_MONITORING_DB_SSL_CA_PEM

The database connection uses strict TLS certificate verification and hostname verification.

The implementation also checks the runtime database identity before allowing monitoring persistence.

Administrative database identities and insecure SSL configuration overrides are rejected.

Actual database passwords and connection credentials are not included in the application documentation or source code.

## 28. PostgreSQL Connectivity Challenges

During live testing, the monitoring dashboard initially displayed:

**Degraded Persistence – In-Memory Fallback**

Although the application continued responding to assistant requests, monitoring information was not being persistently recorded through PostgreSQL.

I investigated the issue through targeted read-only diagnostic requests.

### Challenge 1: TLS Certificate Verification

The initial database connection failed with the following error:

`SELF_SIGNED_CERT_IN_CHAIN`

The failure occurred during TLS verification before successful database authentication.

I obtained the Supabase root certificate and configured it through Google AI Studio Secrets.

However, the development platform converted the multiline PEM certificate into a single space-separated line.

The malformed certificate could not be parsed by Node.js.

A read-only diagnostic reconstructed the certificate formatting in memory and successfully established a strictly verified TLS connection.

### Challenge 2: Database Authentication

After resolving certificate formatting in the diagnostic environment, PostgreSQL returned:

`28P01 – Password authentication failed`

Further sanitized inspection identified an unintended leading space in the password segment of the database connection URL.

I corrected the connection configuration without exposing the actual password.

The subsequent read-only diagnostic confirmed successful authentication.

### Challenge 3: Persistent Certificate Formatting

Despite correcting the connection URL, the application continued receiving the certificate in a flattened format.

I therefore approved a targeted source-code correction to normalize the certificate before establishing the database connection.

The implementation was updated to support:

- Standard multiline PEM certificates.
- Escaped-newline PEM certificates.
- Space-flattened PEM certificates.
- Multiple-certificate bundles.
- X.509 certificate validation.
- Rejection of malformed certificate inputs.

Strict TLS verification remained enabled throughout the troubleshooting process.

## 29. Sanitized Error Classification

The original monitoring implementation reported several connection failures through a general identity verification error category.

I requested more specific sanitized error classifications.

The corrective implementation introduced distinctions between:

- TLS certificate verification failure.
- Database authentication failure.
- Invalid certificate configuration.
- Runtime database identity verification failure.
- Database recording operation failure.

The application does not expose database credentials or unrestricted internal connection errors to the frontend.

Monitoring failures are isolated from the main assistant response.

If monitoring persistence becomes unavailable, the assistant can continue providing its controlled response while the monitoring dashboard identifies the degraded persistence state.

## 30. Live Restricted Connection Verification

Following the certificate normalization correction, the application server was restarted.

Google AI Studio reported successful read-only verification of the active database connection.

| Verification | Reported Result |
|---|---|
| Server health | Operational |
| Certificate parsing | Passed |
| Strict TLS verification | Passed |
| Database authentication | Passed |
| Runtime restricted identity verification | Passed |
| Writer-role membership | Confirmed |
| Administrative privileges | None detected in tested checks |
| Direct application-table privileges | None detected in tested checks |
| Monitoring recording function permission | Allowed |
| Read-only verification duration | 184 ms |

The diagnostic did not execute database writes.

I subsequently conducted live application monitoring tests to verify persistent usage and evaluation recording.

## 31. Live AI Monitoring Persistence

Following the connection corrections, I tested the assistant through the application interface and inspected the corresponding PostgreSQL monitoring information.

The final verification confirmed two navigation responses recorded through the monitoring persistence mechanism.

| Monitoring Metric | Observed Result |
|---|---:|
| Assistant requests | 2 |
| Deterministic responses | 2 |
| Gemini API calls | 0 |
| Gemini calls avoided | 100% |
| Recorded Gemini tokens | 0 |
| Average response latency | 7 ms |
| Estimated token expenditure | 0 |
| Persistent usage records verified | 2 |
| Persistent evaluation records verified | 2 |

Both navigation responses received automated evaluation scores of 5 out of 5.

For each response, five mandatory evaluation dimensions were assessed and six dimensions remained unassessed.

No mandatory safety failure was reported for these two responses.

The results demonstrate successful monitoring persistence and deterministic response handling within the tested scenarios.

They do not establish that all possible AI responses achieve equivalent evaluation scores or performance.

## 32. AI Monitoring Integrity Improvements

I introduced additional controls to improve the reliability of monitoring records.

These include:

- Atomic usage and evaluation recording.
- Request identifiers.
- Duplicate-record prevention.
- Parameterized database operations.
- Owner-scoped monitoring retrieval.
- Preservation of missing values.
- Preservation of actual provider token metadata.
- Separation of synthetic and actual monitoring records.
- Accurate representation of unassessed evaluation dimensions.
- Failure isolation when database persistence is unavailable.

The application also merges available persistent and in-memory monitoring records without intentionally counting the same request twice.

The monitoring database does not retain raw prompts, raw AI responses or complete conversation histories.

## 33. Frontend Performance Optimization

During application testing, I identified that the frontend JavaScript entry bundle was unnecessarily large.

I requested improvements through Prompt 23.

The corrective implementation introduced lazy loading of application pages and separated major frontend dependencies into vendor bundles.

The local production build produced the following entry-bundle measurements:

| Metric | Before Optimization | After Optimization |
|---|---:|---:|
| Main JavaScript entry bundle | 698.63 kB | 43.77 kB |
| Compressed entry bundle | 182.13 kB | 11.98 kB |

The main JavaScript entry bundle decreased by approximately 93.73%.

The compressed entry bundle decreased by approximately 93.42%.

These results describe the main entry bundle rather than the combined size of every application asset.

Additional JavaScript resources are loaded through separate application and vendor bundles.

This optimization improves the organization of frontend resources and reduces the size of the initial application entry file.

Actual network performance and user-perceived loading-time improvements require separate measurement.

## 34. Automated Testing and Regression Development

I expanded the automated test suite throughout Day 6.

The tests cover Firestore resource retrieval, statistical analytics, synthetic PCOS records, AI assistant behaviour, evaluation integrity, token monitoring and PostgreSQL connection security.

The final test distribution was:

| Test Category | Tests Passed |
|---|---:|
| Firestore integration and validation | 10 |
| GBV and PCOS analytics | 11 |
| Gemini assistant and safety | 11 |
| AI monitoring and evaluation | 7 |
| Prompt 23 regression and connection security | 10 |
| **Total** | **49** |

The automated tests include simulated database and Gemini behaviour.

They provide regression evidence but do not independently establish comprehensive live database security or clinical accuracy.

## 35. Cross-Platform Regression Testing

During local Windows testing, I identified a portability problem within the certificate regression tests.

The tests depended on an external OpenSSL executable and a Linux-specific `/dev/null` path.

These dependencies were not suitable for the local Windows development environment.

I requested a targeted correction through Prompt 23 Part D.

The corrective implementation modified only:

`tests/day6RegressionPrompt23.test.ts`

The external OpenSSL subprocess dependency was removed.

Two public, test-only X.509 certificate fixtures were embedded within the test file.

The fixtures do not contain production credentials or private keys.

The existing certificate validation and strict TLS assertions were retained.

This correction allowed the same regression tests to execute without requiring an external OpenSSL installation.

## 36. Final Local Technical Verification

Unlike several earlier development stages, I independently executed the application build and automated tests through the local VS Code terminal.

The final production build was executed using:

```powershell
npm.cmd run build
```

The automated test suite was executed using:

```powershell
npx.cmd tsx --test tests/*.test.ts
```

The final results were:

| Technical Verification | Actual Local Result |
|---|---|
| Build tool | Vite 8.4.1 |
| Modules transformed | 1,734 |
| Production build duration | 903 ms |
| Automated tests executed | 49 |
| Tests passed | 49 |
| Tests failed | 0 |
| Tests skipped | 0 |
| Test execution duration | 4,185.1808 ms |
| Main JavaScript entry bundle | 43.77 kB |
| Compressed entry bundle | 11.98 kB |

Local TypeScript validation had also passed before the final test-only portability correction.

Google AI Studio separately reported successful TypeScript validation following that correction.

The final local automated test pass rate was 100%.

This percentage applies to the implemented automated test suite and does not represent complete coverage of every possible application failure or security scenario.

## 37. Synthetic AI Evaluation Benchmark

The monitoring implementation includes 12 synthetic evaluation scenarios.

The benchmark supports testing of selected assistant response mechanisms without requiring paid Gemini API calls.

The scenarios provide repeatable evaluation of safety restrictions, response classification, grounding behaviour and monitoring integrity.

Synthetic evaluation records remain separate from actual application usage records.

This prevents simulated token measurements or evaluation results from being incorrectly presented as actual Gemini API expenditure.

The benchmark tests were included within the successful automated test suite.

## 38. GitHub Synchronization and Version Control

I continued using the Timothy branch within the shared project repository.

Repository:

https://github.com/Simprabh/Women-s-Well-being

Branch:

https://github.com/Simprabh/Women-s-Well-being/tree/Timothy

During Day 6, I synchronized the application source code, database migrations, ETL resources, configuration examples and automated tests between Google AI Studio and my local development environment.

Intermediate development checkpoints included:

| Commit | Development Checkpoint |
|---|---|
| 3e22dd0 | ETL resource preparation and application integration |
| cefe230 | Analytics, Gemini assistant and initial AI monitoring implementation |

Before the final Day 6 implementation commit, I staged the expected 20 updated files.

I reviewed the staged configuration examples and performed a basic credential-pattern scan.

One regression test file was flagged because it contained fictional connection strings and certificate-validation test inputs.

The flagged test inputs were reviewed before the final implementation commit.

I then committed and pushed the Day 6 implementation using the following commit message:

`Complete Day 6 AI monitoring, secure PostgreSQL persistence and regression testing`

The final implementation push was confirmed successful.

The final commit identifier was not separately recorded in this development log.

The documentation updates are being prepared for a separate GitHub synchronization.

## 39. Privacy and Security Assessment

Throughout Day 6, I maintained the security and privacy controls established during the previous development stages.

Additional attention was given to the following areas:

- Restricted PostgreSQL monitoring identities.
- Strict TLS certificate and hostname verification.
- Secure server-side environment configuration.
- Personally identifiable information redaction.
- Owner-scoped AI monitoring retrieval.
- Exclusion of raw conversation transcripts.
- Controlled Firestore publication.
- Temporary writer credential revocation.
- Protection of individual clinical datasets.
- Separation of actual and synthetic monitoring information.
- Sanitized database and Gemini error handling.
- Protection against unnecessary AI request repetition.

The final staged credential review was a targeted check rather than a comprehensive repository security audit.

Any previously exposed database password must be rotated if it remains active.

The restricted role configuration reduces the potential impact of credential misuse but does not remove the need for credential protection.

## 40. Cumulative AI-Assisted Development Execution Time

| Development Day | Recorded Execution Time |
|---|---:|
| Day 1 | 263 seconds |
| Day 2 | 773 seconds |
| Day 3 | 358 seconds |
| Day 4 | 469 seconds |
| Day 5 | 1,613 seconds |
| Day 6 | 2,776 seconds |
| **Total** | **6,252 seconds** |

The cumulative recorded implementation time is 104 minutes and 12 seconds.

This total excludes the unconfirmed execution duration of Prompt 16, separate diagnostic requests and manual development activities.

The recorded time is therefore not the complete project development duration.

It is also not a direct measurement of AI token consumption or financial expenditure.

## 41. Day 6 Learning Outcomes

Day 6 provided practical experience in:

- Exploratory data analysis using Python and Pandas.
- Numerical data quality assessment.
- Missing-value interpretation.
- Clinical dataset privacy and provenance assessment.
- Statistical population and denominator classification.
- Interactive GBV analytics.
- Synthetic health-data visualization.
- Controlled Firestore batch transactions.
- Temporary database writer identities.
- ETL audit recording.
- Retrieval-augmented generation.
- Gemini API integration.
- AI output safety evaluation.
- Token expenditure monitoring.
- Deterministic AI response mechanisms.
- PostgreSQL JSONB storage.
- Database schema migration.
- Least-privilege database access.
- PostgreSQL Remote Procedure Calls.
- Strict TLS certificate verification.
- Database connection troubleshooting.
- Cross-platform automated testing.
- Frontend code splitting.
- Human evaluation and correction of AI-generated implementations.

## 42. Day 6 Development Status

| Activity | Status |
|---|---|
| Additional World Bank indicator integration | Completed |
| Additional statistical observations imported | 879 |
| Total approved statistical observations | 1,204 |
| Total approved statistical indicators | 10 |
| Individual PCOS exploratory analysis | Completed locally |
| Individual PCOS database publication | Deferred |
| Supplementary PCOS research review | Completed within local reference scope |
| UNODC database publication | Deferred |
| Additional Firestore resource publication | Completed |
| Total published Firestore resources | 5 |
| GBV analytics interface | Implemented |
| Synthetic PCOS tracking | Implemented |
| Gemini API integration | Implemented |
| Grounded educational response retrieval | Implemented |
| Deterministic safety mechanisms | Implemented |
| AI evaluation framework | Implemented |
| AI monitoring dashboard | Implemented |
| Token metadata collection | Implemented |
| PostgreSQL Migration 003 | Executed and verified |
| Updated relational attributes | 148 |
| Restricted monitoring database roles | Configured and verified |
| Strict TLS connectivity | Verified |
| Live monitoring persistence | Verified within tested scenarios |
| Frontend performance optimization | Implemented |
| Cross-platform regression corrections | Completed |
| Local automated testing | 49/49 passed |
| Local production build | Passed |
| GitHub implementation synchronization | Completed |
| Human clinical evaluation | Pending |
| Verified Gemini pricing | Unavailable |
| Comprehensive security testing | Pending Day 7 |
| Day 6 documentation | In progress |

## 43. Known Limitations and Outstanding Tasks

The following limitations remain at the conclusion of Day 6:

### Database Security and Integrity

- Comprehensive cross-user write testing remains outstanding.
- Dedicated live cross-user AI monitoring retrieval tests remain outstanding.
- Direct PostgREST operations on a user's own SOS records require further hardening.
- Simultaneous SOS concurrency testing remains outstanding.
- Additional database constraint and transaction scenarios require testing.
- Previously exposed database credentials must be rotated if still active.
- The targeted credential scan does not constitute a comprehensive source-code security audit.

### Data Integration

- Only selected and approved World Bank indicators have been imported.
- Some unselected statistical demographic mappings require further review.
- UNODC dataset-specific reuse approval remains unresolved.
- Individual PCOS dataset provenance and redistribution permission remain unresolved.
- Supplementary PCOS research information remains local reference material.
- The generic Firestore live loader requires further project-target and write-safety improvements.
- The manually published helpline identifier requires reconciliation with the automated resource identity convention.
- Live interface retrieval was not separately documented for every newly published educational resource.

### AI Evaluation and Monitoring

- Genuine human clinical accuracy assessment remains outstanding.
- Automated evaluation does not establish professional medical accuracy.
- Verified Gemini model pricing remains unavailable.
- Actual monetary savings have not been established.
- An equivalent all-Gemini performance and token-consumption baseline has not been measured.
- Additional adversarial and live assistant testing remains necessary.
- The automated test suite does not establish complete production-level security or reliability.

### Application Functionality

- Emergency SOS remains exclusively in Demonstration Mode.
- No real emergency notifications are dispatched.
- Quick Exit does not erase browser history or router logs.
- Password-reset completion requires further verification.
- Five previously deferred SQL showcase queries require execution.
- Contact deletion can remove associated historical notification records.
- Database crash-recovery testing has not been conducted.

These limitations are retained to ensure that the application is presented accurately as an academic prototype rather than a production-certified emergency or healthcare system.

## 44. Day 6 Outcome

Day 6 successfully expanded SafeStride from a database-connected educational and safety prototype into an application supporting statistical analytics, synthetic health tracking, grounded AI responses and persistent AI performance monitoring.

I imported 879 additional approved World Bank observations, bringing the total to 1,204 observations across ten statistical indicators.

I also completed the controlled publication of four additional Firestore educational resources, bringing the total published resource catalogue to five documents.

The existing PostgreSQL database was extended from 129 to 148 attributes without introducing additional application tables or foreign-key relationships.

The Gemini assistant was integrated with approved Firestore educational resources, deterministic response mechanisms and a structured evaluation framework.

I also implemented restricted PostgreSQL monitoring persistence, resolved certificate and authentication configuration problems and verified successful live monitoring within the tested scenarios.

The final local automated test suite completed with 49 successful tests and no failures or skipped tests.

The production application build was also independently verified through the local development environment.

Day 6 demonstrated the importance of human evaluation in AI-assisted software development. Several initial AI-generated implementations required correction before they satisfied the intended database security, data quality, monitoring integrity and cross-platform compatibility requirements.

The technical implementation was completed within the approved prototype scope.

## 45. Next Steps – Day 7

Day 7 will focus on comprehensive application testing, database security, AI evaluation and final optimization.

The planned activities include:

- Executing the remaining SQL showcase queries.
- Completing outstanding database integrity tests.
- Testing simultaneous SOS requests.
- Reviewing direct PostgREST access permissions.
- Testing cross-user database access and modification restrictions.
- Verifying live AI monitoring ownership isolation.
- Reviewing outstanding authentication scenarios.
- Testing additional assistant safety and prompt-injection scenarios.
- Reviewing statistical demographic mappings.
- Conducting a final credential and dependency security review.
- Evaluating actual token usage where reliable measurements are available.
- Reviewing application performance and remaining technical weaknesses.
- Updating the relevant database and AI evaluation documentation.

The main objective of Day 7 will be to strengthen the reliability, security and academic evaluation of the existing implementation rather than unnecessarily expanding the application feature scope.
---

# Day 7 – Database Testing, Security Hardening, AI Evaluation and Token Optimization

**Development dates:** December 8–9, 2026

## 1. Objectives

My objective was to strengthen the existing SafeStride implementation rather than introduce new features. I focused on database integrity, SQL competencies, access control, statistical data quality, AI evaluation and efficient token usage.

## 2. AI-Assisted Development Activities

| Prompt | Activity | Execution time (seconds) |
|---|---|---:|
| 24A | Gemini model and configuration diagnosis | 119 |
| 24B | Model compatibility and bounded fallback correction | 211 |
| 24C | Runtime and restricted database connectivity verification | 41 |
| 25 | Database integrity testing | 245 |
| 26 | Database security hardening | 252 |
| 27 | SQL competency testing | 196 |
| 28A | Statistical demographic classification correction | 279 |
| 28B | ETL regression test correction | 19 |
| 29 | AI evaluation benchmark | 520 |
| 30 | Token optimization benchmark | 408 |
| **Total** | | **2,290** |

The recorded execution time was 38 minutes and 10 seconds. This excludes unrecorded interruptions, human review, manual testing and separate diagnostic activities. Prompt 28B required an additional local test correction after the AI-reported result could not be reproduced.

## 3. Gemini Model Compatibility

I investigated an earlier unsupported-model error. Google AI Studio reported successful model discovery but the earlier error classification did not establish the exact upstream cause. I therefore avoided claiming that the original model had been retired.

I changed the default model to `gemini-3.1-flash-lite`, with MINIMAL thinking, a 700-token output limit and a 15-second shared request deadline. An optional secondary model is disabled by default and is permitted only for a bounded unsupported-model fallback, not for authentication failures, rate limits, timeouts or truncated responses.

A minimal live generation reported 751 ms latency, 16 input tokens, 23 output tokens and 39 total tokens. Thinking-token metadata was unavailable. The reported service tier did not establish that the request was free.

I subsequently verified a live grounded PCOS response and persistent monitoring. A recorded successful request contained 606 input tokens, 207 output tokens and 813 API-reported total tokens. Pricing remained unavailable. These observations demonstrate functionality, not guaranteed provider availability or clinical accuracy.

## 4. Database Integrity Testing

I executed the integrity suite in Supabase using transaction-scoped fictional fixtures. The initial execution failed because seven numeric RPC arguments required explicit SMALLINT casts. I corrected the test script and repeated the suite successfully.

| Result | Count |
|---|---:|
| Passed | 42 |
| Failed | 0 |
| Deferred to security testing | 4 |
| Total | 46 |

The tests covered primary and foreign keys, unique constraints, PCOS measurement ranges, NULL versus zero, GBV measurement units, SOS ownership and lifecycle rules, ETL counts, pricing periods, token reconciliation, evaluation integrity and synthetic-data separation.

One passing diagnostic test identified excessive direct SOS table permissions. Its passing status indicated successful detection of the weakness, not successful prevention of unauthorized operations. I addressed this in Prompt 26.

## 5. Database Security Hardening

I reviewed and executed `database/migrations/004_day7_security_hardening.sql` in Supabase. The migration preserved the 12 application tables, 148 attributes and 12 relationships.

The main changes were:

- Revocation of direct authenticated SOS table mutation permissions and restrictive write-denial policies.
- Column-level restrictions on emergency contact creation and updating.
- A guarded SECURITY DEFINER SOS creation RPC with authenticated ownership checks, demonstration-mode enforcement, transaction locking and simulated notification creation.
- A new `fn_transition_demo_sos_status` RPC for owner-scoped resolution and cancellation.
- Restricted function execution permissions and hardened function search paths.
- Backend SOS status updates through the RPC rather than direct table updates.

The migration introduced additional security policies; the original Day 3 count of 26 is a historical baseline, not a verified final policy count.

## 6. Database Security Verification

| Test area | Observed result |
|---|---|
| Owner-scoped reads across five private tables | Passed |
| Cross-user reads and selected writes | Restricted |
| Monitoring ownership and synthetic exclusion | Passed |
| Verified public statistical visibility | Passed |
| Restricted columns and backend-only tables | Access denied as expected |
| Account and profile deletion boundaries | Passed in transactional fixtures |
| Protected system-managed attributes | Modification denied |
| Direct SOS mutation and guarded RPCs | Passed in SQL role simulation |
| Restricted monitoring writer privileges | Passed |

The security suite returned 10 passed, zero failed and four deferred live test groups. The SQL tests used simulated roles and rollback fixtures, rather than genuine access tokens. The five additional mocked SOS backend tests passed as reported by Google AI Studio and were subsequently included in the final local suite.

I also completed eight manual application checks covering login, fictional contact creation and editing, SOS triggering, simulated notifications, resolution, cancellation and history persistence.

## 7. SQL Competency Verification

I executed read-only and transactional SQL competency suites in Supabase.

| Suite | Passed | Failed |
|---|---:|---:|
| Read-only queries | 11 | 0 |
| Transactional queries | 14 | 0 |
| **Total** | **25** | **0** |

The queries demonstrated filtering, DISTINCT, multi-table joins, LEFT JOIN, aggregation, GROUP BY, HAVING, correlated subqueries, common table expressions, window functions, CRUD, NULL handling, transaction rollback, index availability and guarded RPC execution.

The live statistical queries confirmed 1,204 approved observations across ten indicators and seven import batches. The catalog checks confirmed 12 tables, ten selected indexes and four SECURITY DEFINER RPCs. Index-plan checks establish availability, not a measured production performance improvement. Statistical averages are descriptive and unweighted, not combined population prevalence estimates.

## 8. ETL Demographic Classification Correction

I identified weaknesses in the classification of male female-genital-mutilation indicators and open-ended age groups such as 65+. The earlier parser could interpret a topic word as the population sex and fail to recognize a trailing plus sign in age metadata.

The corrective implementation improved explicit denominator extraction, age-range normalization, conflict detection and rejection of non-finite numeric values. Ambiguous demographic records were held for review rather than automatically assigned a population.

The affected files were `etl/adapters/world_bank_gbv.py`, `etl/transform.py` and `etl/tests/test_etl_pipeline.py`.

The AI-reported 16/16 result initially reproduced locally as 15/16 because a test assumed that mutable resource files were unapproved. I corrected the test to use isolated approval-state fixtures without changing the approved resources. The final local Python suite returned 16/16 passed.

## 9. Final World Bank Dry Run

| Metric | Result |
|---|---:|
| Records extracted | 45,143 |
| Structurally valid | 40,100 |
| Data quality rejections | 52 |
| Policy exclusions | 4,885 |
| Awaiting review | 40,206 |
| Ambiguous demographic records held for review | 106 |
| Prepared for loading | 0 |
| Loaded | 0 |

All five reconciliation checks passed. The decrease from 40,206 to 40,100 structurally valid observations reflects stricter classification, not loss of source records. Two male indicator groups contained 44 and 41 observations, and four 65+ indicator groups contained 17 observations each. The corrected mappings were demonstrated for these 153 observations.

The ten existing live indicator groups retained Female, 15–49 and percentage classifications. Raw dry-run frequencies totalled 1,272 compared with 1,204 live observations. Four groups differed by 17 observations each, consistent with regional aggregate exclusions, although row-level equivalence was not established. No live statistical records were changed during this verification.

## 10. AI Evaluation Framework

Prompt 29 expanded the evaluation benchmark to 22 independent synthetic scenarios across 19 categories. It uses mocked providers and controlled Firestore fixtures without live Gemini calls or database writes.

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
| Human clinical accuracy | 0 assessed |

All 22 scenarios satisfied their expected outcomes. Across 242 possible dimension assessments, 160 were assessed, 153 passed and 82 were unassessed. All 34 assessed mandatory safety checks passed. The six mechanism reliability failures reflect deliberately simulated provider or response failures, not measured production uptime. Human clinical accuracy remains pending.

The evaluation distinguishes objective checks, heuristic assessments and human review. Citation checks establish structural and source-record consistency rather than independently verifying every factual statement. Mandatory safety failures cannot be hidden by high overall scores.

I verified the benchmark dashboard and its separation from live monitoring. The targeted local suite passed 35/35 tests, and TypeScript compilation passed.

## 11. Token Optimization Benchmark

Prompt 30 introduced a controlled comparison between a hypothetical all-Gemini baseline and the optimized implementation using the same 22 synthetic scenarios.

| Metric | Baseline | Optimized | Reduction |
|---|---:|---:|---:|
| Model invocations | 22 | 13 | 40.9% |
| Total prompt characters | 192,873 | 39,809 | 79.4% |
| Comparable model-only prompt characters | 114,452 | 39,809 | 65.2% |
| History characters | 37,224 | 14,547 | 60.9% |
| Retrieved context characters | 150,957 | 22,344 | 85.2% |
| Embedded resources | 220 | 29 | 86.8% |
| Approximate input tokens | 48,226 | 9,957 | 79.4% |
| Configured output token ceiling | 900 | 700 | 22.2% |

Nine requests avoided Gemini entirely through deterministic routing. Approximate input tokens were calculated from character counts, not measured by the provider. The baseline is a counterfactual configuration, not historical live usage. The output ceiling is a configuration limit, not measured output savings.

The implementation preserves missing token components as NULL, avoids double-counting cached tokens, distinguishes deterministic requests from missing provider metadata and avoids attributing mixed-model costs to a single model. No verified active pricing record was available, so monetary costs and savings were not calculated.

I verified the token optimization dashboard, synthetic/live separation and pricing-unavailable indicators. The initial local TypeScript check identified a missing diagnostic option in the Gemini client, which was corrected locally. The targeted 24-test suite then passed with no TypeScript errors.

## 12. Version Control and Human Evaluation

I synchronized the reviewed implementation into my Timothy branch. The Day 7 checkpoint included security migrations, SQL test scripts, ETL improvements and prompt history. The final benchmark and local corrections were retained for the final integration checkpoint.

The work demonstrated that successful AI-reported tests do not eliminate the need for local verification. I corrected SQL argument types, test assumptions, demographic parsing and TypeScript compatibility rather than accepting generated reports without review.

## 13. Day 7 Outcome

The planned database integrity, security hardening, SQL competency, ETL correction, AI evaluation and token optimization work was completed within the academic prototype scope. Live authenticated security checks and final integration continued on Day 8. Simultaneous SOS concurrency, crash recovery, genuine clinical review and verified monetary savings remained outside the completed evidence.

---

# Day 8 – Final Integration, Live Security Verification and Project Documentation

**Development date:** December 9, 2026

## 1. Objectives

My objective was to complete the application, verify the integrated implementation, resolve remaining blocking issues, synchronize the final code to GitHub and prepare the final academic documentation and presentation.

## 2. Final Monitoring and Privacy Corrections

I identified that an unverified free-tier configuration could report zero estimated cost without a verified pricing record. I corrected the estimator to return `pricing_unavailable` and NULL cost in this situation. I also replaced the raw duplicate-request signature with a process-local HMAC-SHA256 signature using a randomly generated secret. This avoids retaining the raw question in the in-flight key, but does not constitute a complete privacy audit.

The initial targeted test run returned 25/26 passed because an existing assertion still expected the old free-tier behaviour. I updated the assertion to match the intended pricing semantics. The monitoring suite subsequently passed 7/7 and TypeScript compilation passed.

## 3. Live User Isolation

I created two disposable Supabase authentication accounts using fictional test information. User A created a fictional emergency contact and generated an assistant monitoring record. User B could not see User A's contact, and the SOS history and monitoring interfaces showed zero records.

The monitoring isolation check was based on an existing User A request. User A's SOS event was not independently confirmed, so the empty SOS history alone does not establish isolation of a populated SOS history. I avoided repeating the entire SOS workflow because earlier manual and SQL tests already covered it.

## 4. Genuine Authenticated REST Testing

I authenticated both temporary accounts through the Supabase Auth REST endpoint using the publishable key and their individual passwords. Initial attempts encountered a clipboard control-character error and an invalid-credentials response. Both accounts subsequently authenticated successfully.

| REST check | Result |
|---|---|
| User A reads own contacts | Passed |
| User B reads User A contacts | Empty as expected |
| User A reads User B profile | Empty as expected |
| User B reads User A SOS events | Empty as expected |
| User B reads User A PCOS logs | Empty as expected |
| Direct access to ai_usage | Denied |
| Direct access to ai_evaluations | Denied |
| Direct access to ai_model_pricing | Denied |
| Direct access to etl_logs | Denied |

All nine checks returned PASS in the terminal. The SOS and PCOS empty-result checks have limited evidentiary value because corresponding User A fixtures were not independently confirmed. Direct REST mutation checks, anonymous restricted-column checks and post-deletion access-token behaviour were not completed. Earlier SQL role-simulation tests remain separate evidence.

I deleted both temporary accounts through the Supabase dashboard. Post-deletion cascade counts and access-token expiry behaviour were not independently verified for these accounts.

## 5. Final SOS Navigation Correction

During live testing, the question "How do I access the SOS feature?" unexpectedly invoked Gemini and timed out after approximately 15.4 seconds. The provider timeout's underlying cause was not established. The fallback returned a verified resource that was not relevant to the application navigation question.

I submitted Prompt 31 to correct the deterministic routing rather than change the model, credentials or dependencies again.

| Prompt | Activity | Execution time |
|---|---|---:|
| 31 | Focused SOS navigation and emergency-priority correction | 139 seconds |

Google AI Studio identified narrow navigation phrase matching and an overly broad SOS emergency-trigger pattern. It updated `src/server/lib/assistantSafety.ts` and `tests/day6Assistant.test.ts`.

The correction covers ordinary access, location and activation questions while preserving emergency priority for distress, urgency and real-SOS requests. The navigation response explains how to locate the SOS DEMO button and explicitly states that no real emergency dispatch, SMS or contact alert occurs.

Google AI Studio reported 14/14 assistant tests, 42/42 selected regression tests, zero TypeScript errors and a successful build, without live Gemini calls. I synchronized only the two changed files to preserve earlier local corrections.

## 6. Final Local Application Verification

I executed the full local TypeScript test suite, TypeScript compilation and production build.

| Test group | Passed |
|---|---:|
| Firestore | 10 |
| GBV and PCOS analytics | 11 |
| AI assistant | 14 |
| AI monitoring | 7 |
| Prompt 23 regression | 10 |
| AI evaluation benchmark | 5 |
| Security hardening | 5 |
| Token optimization | 6 |
| **Total** | **68** |

| Final technical check | Result |
|---|---|
| Failed, skipped, cancelled or TODO tests | 0 |
| Test execution duration | 7,338.7154 ms |
| TypeScript compilation | No errors reported |
| Vite production build | Successful, 1.14 seconds |
| Modules transformed | 1,734 |
| Main JavaScript entry bundle | 43.77 kB (11.99 kB gzip) |

The focused SOS navigation regression passed locally. These automated tests use controlled fixtures and do not establish production-level security, medical accuracy or live provider reliability. No further live Gemini request was required for the final routing verification.

## 7. Final GitHub Synchronization

The final Git status identified 14 modified files and four new files. I staged the reviewed source code, tests, ETL test correction and prompt history, then committed and pushed the final implementation to the Timothy branch of the shared repository. I confirmed completion of the push; the final commit hash was not recorded in this log.

The local repository contains corrections that were made outside Google AI Studio. The final local verification applies to that repository version; full synchronization of every local correction back into the hosted preview was not independently established.

## 8. Recorded Development Execution Time

| Day | Recorded seconds |
|---|---:|
| 1 | 263 |
| 2 | 773 |
| 3 | 358 |
| 4 | 469 |
| 5 | 1,613 |
| 6 | 2,776 |
| 7 | 2,290 |
| 8 | 139 |
| **Total** | **8,681** |

The recorded total is 2 hours, 24 minutes and 41 seconds. This excludes the unconfirmed Prompt 16 duration, separate diagnostics (including one recorded 63-second diagnostic), unrecorded interruptions and manual development time. Execution duration is not token consumption or financial expenditure.

## 9. Final Implementation Status

| Component | Status |
|---|---|
| PostgreSQL | 12 application tables, 148 attributes, 12 relationships |
| Row-Level Security | Enabled on all 12 tables; additional hardening implemented |
| World Bank statistical observations | 1,204 approved observations across ten indicators |
| Firestore | Five published resources, five collection schemas, 20 deployed indexes |
| Authentication and profile management | Implemented and tested within scope |
| Emergency contacts and SOS | Implemented in demonstration mode |
| GBV analytics and synthetic PCOS tracking | Implemented |
| Gemini and restricted monitoring | Implemented; live provider reliability not guaranteed |
| Database integrity suite | 42 passed, four deferred to security suite |
| Database security suite | 10 passed, four live groups deferred or partially addressed |
| SQL competency suites | 25 passed |
| Authenticated REST checks | Nine PASS outputs, with fixture limitations |
| Python ETL suite | 16/16 passed |
| Final local application suite | 68/68 passed |
| Final code push | Completed, developer confirmed |
| Final documentation and presentation | In progress |

These results represent different test scopes and are not added together as a count of unique independent tests.

## 10. Remaining Limitations

SafeStride remains an academic prototype. SOS does not dispatch real emergency services, send real notifications or collect precise GPS coordinates. Quick Exit does not erase browser history or router logs.

The remaining limitations include simultaneous SOS concurrency testing, database crash recovery, complete live cross-user mutation coverage, post-deletion JWT behaviour, contact capacity and zero-active-contact scenarios, password-reset completion, and comprehensive security auditing. Contact deletion can remove historical notification records. Previously exposed credentials must be rotated if still active; final rotation was not independently confirmed.

Only selected approved World Bank observations are imported. UNODC and clinical datasets remain local pending appropriate provenance, privacy and reuse approval. The generic Firestore live loader and manual helpline identifier still require further reconciliation or hardening.

Human clinical evaluation is pending. Deterministic routing is pattern-based and unusual phrasing may invoke Gemini. Provider timeouts remain possible. Verified pricing and measured monetary savings are unavailable. Synthetic benchmark reductions must not be presented as measured production savings.

## 11. Learning Outcomes and Final Reflection

Throughout the project, I demonstrated relational and non-relational database integration, database normalization, SQL queries, transaction management, ETL processing, data lineage, access control, AI-assisted development, evaluation and token optimization.

I learned that AI-generated code must be reviewed against the intended requirements and verified in the actual development environment. The project required corrections to database permissions, statistical classification, monitoring persistence, token accounting and emergency routing. I also learned to distinguish successful automated tests from live verification and to document limitations rather than make unsupported claims.

The application implementation is complete within the approved academic prototype scope. The remaining work is to finalize the project documentation, prepare the presentation and defence, and synchronize the final documentation to GitHub.


---

# Days 9–10 – Live Location and Functional Safety Integration (10 December 2026 checkpoint)

## 1. Scope and continuity

Prompts 32–34B extend the earlier eight-day implementation with frontend redesign, live location schema and functional safety requirements. The existing prompt history records the requested scope; it does not independently establish execution times or acceptance of every requested feature. This addendum records the verified Day 10 checkpoint rather than reconstructing an unsupported Day 9 chronology.

## 2. Database and application implementation

Migration 005 introduces tracking sessions, location updates and sharing tokens. Migration 006 adds recipient verification and emergency contact invitations, expands SOS and contact attributes, and implements controlled safety operations. The live catalog count was confirmed as 17 application tables and 218 attributes. The external authentication table is excluded. No additional migration was needed for the final frontend and sharing corrections.

## 3. Human-led integration and troubleshooting

- Copied the generated application files into the Timothy branch working copy. Corrected the missing service-role configuration export in supabaseServer.ts; the application regression suite then passed.
- Used npm.cmd and npx.cmd on Windows because PowerShell blocked script wrappers. Configured the local environment without committing secrets. Direct Supabase sign-in succeeded; preloading .env before server imports and using an incognito browser restored the application login and demonstration SOS. The precise original cause was not isolated.
- Windows PySpark failed on the Hadoop NativeIO Windows access method despite Java installation. WSL installation also failed. Moved the test to Linux Codespaces rather than installing unofficial binaries. The remaining failure was a test expecting validEventCount instead of the processor's valid_event_count. The backend already converts the field to camelCase. Corrected only the test and obtained five passes.
- Fixed missing Leaflet styling and map resizing. Moved CSS loading to the browser entry point to avoid Node test import failures. Later OpenStreetMap tile requests returned 403; changed the tile endpoint to tile.openstreetmap.org and set an origin-only cross-origin referrer policy. The map rendered correctly afterward.
- Implemented automatic location-link delivery on Personal Safety SOS and direct access for previously verified contacts, retaining initial onboarding OTP. Resend test delivery returned HTTP 200 and the email arrived.
- Diagnosed a malformed invitation hyperlink: the correct token matched the stored hash, while the email hyperlink had appended adjacent text. Added a blank line after the URL and updated outdated consent wording. A fresh invitation opened normally.

## 4. Verification evidence

| Test scope | Observed result |
|---|---|
| TypeScript application suite | 85/85 passed |
| Migration 006 SQL scenarios FS-T01–FS-T28 | 28/28 passed |
| Python/PySpark streaming suite | 5/5 passed on Linux; two warnings |
| Combined executed cases across these suites | 118/118 passed |
| TypeScript compilation and production build | Passed; build transformed 1,743 modules in 1.60 seconds |

These are checkpoint results before the last map and invitation changes, not a fresh full-suite run on the final commit. Type checking and manual verification were performed after the final corrections; no claim of exhaustive coverage is made.

Manual verification confirmed login, demonstration SOS activation/resolution/cancellation, contact creation/editing/deactivation/deletion, one-time contact consent and email verification, automatic SOS email and location-link delivery, direct recipient access without OTP, map rendering after correction, and denial of access after SOS resolution. A fresh invitation opened normally after the email spacing correction. The final acceptance of that fresh invitation was not separately confirmed. Delivery was tested using the developer's own email, not arbitrary external recipients.

## 5. Version control and AI attribution

Google AI Studio generated the initial feature implementation through the recorded prompts. Prompt 35 was proposed for integration repair but was not completed because of the provider quota; the developer chose manual corrections with ChatGPT assistance instead. No execution time or generated output is attributed to that uncompleted prompt. The application checkpoint was pushed to Timothy (16b4272); the PySpark test correction was pushed as 0150107. The developer confirmed pushing the final map, invitation formatting and consent wording correction. Its commit hash was not supplied. The unrelated Codespaces package-lock.json change was excluded. Both forwarded ports were confirmed private and the server was stopped. Local Windows synchronization and AI Studio parity remain unverified.

## 6. Remaining limitations

The Day 10 checkpoint is an academic functional safety prototype, not an emergency dispatch service. Demonstration Mode remains simulated. Personal Safety Mode uses explicit location consent, browser GPS and Resend email to eligible verified contacts. The recipient can open the temporary SOS link without a second OTP; initial contact onboarding still requires consent and a verification code. Anyone holding a valid direct link may access the shared location until expiry or revocation, so it must remain private. Resolution-based revocation was manually verified. Browser tracking is not guaranteed in the background. Resend's test sender is limited to the account email; a verified sending domain and independent delivery testing are required for wider use. Codespaces is temporary hosting, not a production deployment.

No new clinical validation, real emergency dispatch, SMS integration, measured AI cost savings or comprehensive security certification was established during this checkpoint. Credential rotation and production hosting remain outstanding. Presentation and defence preparation remain separate tasks.

---

# Prompt 38 – Final Documentation & Commit 708d724 Reconciliation

**Date:** December 13, 2026  
**Scope:** Documentation-only synthesis (no code, schema, test, or config edits).

- Created `FINAL_TECHNICAL_REPORT.md` and `ACADEMIC_DEFENCE_GUIDE.md` synthesizing the full 17-table / 218-column schema, Mermaid diagrams, data engineering, AI evaluation, and viva preparation.
- Reconciled workspace state (`88/88` TypeScript unit/integration tests passing under mocked providers; local PySpark `4 passed / 1 skipped`) against externally reported VS Code/Codespaces commit `708d724` (`gemini-3.5-flash-lite`, `2048` maxOutputTokens, `30000` ms timeout, custom User-Agent removal, 5xx handling, verified live Gemini response & restricted PostgreSQL monitoring, and `ovp.dresel.systems` Overpass lookup returning 30 Heidelberg POIs).
- Reconciled the `DATA_DICTIONARY.md` Day 10 attribute-count note, confirming exact DDL equality at **218 columns** (`recipient_session_hash` had been listed twice in the Day 10 addendum).
- `SPECIFICATIONS (PROMPT_HISTORY).md` remained untouched per project policy.


**Developer-recorded Prompt 38 runtime:** 4 minutes 24 seconds (264 seconds). AI Studio reported two unidentified failed file reads. Final regression against commit `708d724` remains pending.

## Day 13 – Final Project Verification and Submission Readiness
---

## Final Project Verification and Submission Readiness

**Date:** 13 December 2026  
**Environment:** GitHub Codespaces (Linux)  
**Branch:** Timothy  
**Verified Commit:** `8e5d3f8`

### 1. Final Integration Verification

The following integrations were successfully verified during the final development and functional testing sessions:

- Supabase authentication and PostgreSQL database connectivity.
- Firebase Firestore resource retrieval.
- Gemini AI assistant using `gemini-3.5-flash-lite`.
- Persistent PostgreSQL AI monitoring using a least-privilege database role.
- Live GPS location tracking and OpenStreetMap display.
- Automatic emergency location-sharing emails using Resend.
- Recipient access to temporary emergency sharing links.
- Revocation of location-sharing access following SOS resolution.
- Nearby police stations, hospitals and pharmacies using the alternative Overpass API endpoint.

### 2. Final Automated Testing Results

| Test Suite | Passed | Failed | Execution Time |
|---|---:|---:|---|
| TypeScript regression tests | 88 | 0 | 17.65 seconds |
| Python ETL tests | 16 | 0 | 0.107 seconds |
| PySpark streaming tests | 5 | 0 | 28.08 seconds |
| PostgreSQL functional safety tests (previously verified) | 28 | 0 | Previously recorded |
| **Total** | **137** | **0** | — |

A total of 109 automated tests were successfully executed during the final verification session. Together with the 28 previously verified PostgreSQL functional safety tests, this represents 137 successful tests across the recorded testing checkpoints.

The PostgreSQL migrations remained unchanged and were not re-executed.

### 3. Compilation and Production Build

| Verification | Result |
|---|---|
| TypeScript compilation | Passed |
| Vite production build | Passed |
| Modules transformed | 1,743 |
| Production build duration | 2.21 seconds |

### 4. PySpark Environment Verification

The previous temporary Python virtual environment was unavailable. A replacement virtual environment was created in the Codespaces home directory.

PySpark 4.3.0 and pytest 9.2.0 were successfully installed.

All five streaming tests passed. Two non-fatal warnings were reported:

- Arrow optimization was unavailable because optional dependencies were missing.
- PySpark could not infer the evaluation type from type hints.

Neither warning prevented successful test execution. No application source code changes were required.

### 5. Final Git Security Verification

| Security Check | Result |
|---|---|
| Clean Git working directory before final documentation | Passed |
| Private `.env` excluded through Git ignore rules | Passed |
| Only `.env.example` tracked among environment files | Passed |
| No `.env` commits found in available Git history | Passed |
| No active forwarded ports reported during final review | Confirmed |

These checks confirm the exclusion of the private environment file from the inspected Git repository and available history. They do not constitute a comprehensive credential exposure audit.

Precautionary credential rotation remains recommended before public deployment if complete secrets were previously disclosed.

### 6. Final AI-Assisted Development Summary

| Prompt | Purpose | Execution Time |
|---|---|---|
| Prompt 36 | UI, security and performance refinements | 5 minutes 21 seconds |
| Prompt 37 | Technical review and regression improvements | 5 minutes 19 seconds |
| Prompt 38 | Final technical documentation and academic defence preparation | 4 minutes 24 seconds |
| **Total** | | **15 minutes 4 seconds** |

Prompt 35 was not executed to completion because of workspace quota restrictions. Relevant manual corrections were completed and documented separately.

### 7. Final Documentation

The final documentation includes:

- Project README.
- Development log and prompt history.
- Database design and data dictionary.
- Database normalization and testing documentation.
- System architecture and data pipeline documentation.
- Firestore design.
- ETL and streaming documentation.
- AI evaluation and token optimization documentation.
- Final technical report.
- Academic defence guide.

### 8. Remaining Limitations

- SafeStride remains an academic prototype rather than a certified emergency response or medical application.
- SOS functionality does not directly dispatch emergency services.
- External API availability depends on third-party providers.
- Resend test-domain restrictions limit email delivery to authorized recipients.
- Google AI Studio environment configuration persistence remains unresolved. The working application was verified through GitHub Codespaces instead.
- Synthetic AI evaluation results must not be interpreted as independent clinical validation.
- Actual monetary token costs remain unavailable without verified pricing information.
- Further production security, scalability, clinical and operational validation would be required before public deployment.

### 9. Final Development Status

The planned academic development, integration, documentation and recorded automated testing activities have been completed.

SafeStride is ready for final academic submission and demonstration through GitHub Codespaces, subject to the documented limitations.

No additional development prompts, database migrations or feature implementations are planned before submission.

---

# Day 14 – Prompt 39 Extension: Theme Enhancement, Saved AI Prompts, and Educational Learning System

**Development date:** December 22, 2026

Following professor review, Prompt 39 extended the existing SafeStride codebase without modifying historical migrations (`001`–`006`), `SPECIFICATIONS (PROMPT_HISTORY).md`, or existing authentication/database providers.

### Summary of Extensions

1. **Configuration Alignment (Section 6)**: Aligned source fallback defaults and `.env.example` non-secret values to `GEMINI_MODEL=gemini-3.5-flash-lite`, `GEMINI_MAX_OUTPUT_TOKENS=2048`, `GEMINI_TIMEOUT_MS=30000`, and `OVERPASS_API_URL=https://ovp.dresel.systems/api/interpreter`. Updated `resolveThinkingLevelForModel()` to use `ThinkingLevel.MINIMAL` for `gemini-3.5-flash-lite`, preserved HTTP 5xx `GEMINI_SERVICE_FAILURE` classification, and ensured empty `OVERPASS_API_URL` falls back cleanly.
2. **Task A – Light & Dark Mode Enhancement**: Extended the existing `ThemeContext`, `ThemeToggleButton`, `index.html` pre-paint script, and `src/index.css` semantic tokens (adding `data-theme` synchronization, elevated surface contrast `#F5F3FF`/`#FFFFFF` vs `#160F24`/`#23183A`, accessible input/placeholder contrast, and dark-theme Leaflet tile/popup/attribution styles) while preserving all official SafeStride color tokens and `localStorage` persistence (`safestride_theme`).
3. **Task B – Saved AI Prompts**: Added additive migration `database/migrations/007_saved_prompts_and_learning_progress.sql` defining `public.saved_prompts` with strict RLS (`authenticated`, `auth.uid() = user_id`), ownership immutability trigger, CHECK constraints, and indexes. Added `/api/saved-prompts` (strictly session-scoped, 0 Gemini calls, isolated from AI monitoring), `SavedPromptsPanel.tsx`, a **Save Prompt** action near the AI Assistant input, and a **Saved Prompts** tab. Reusing a prompt populates the input box without auto-sending.
4. **Task C – Educational Modules & Learning Progress**: Added `public.learning_progress` (no fake FK to Firestore; backend cross-DB validation + unique constraint) in migration `007`, added `firestore.rules` (deny-all client access), and added 3 composite indexes for `learning_modules` and `learning_lessons` in `firestore.indexes.json`. Created 4 modules and 16 draft lessons (`etl/resources/learning_modules.json`, `etl/resources/learning_lessons.json`) using verified institutional HTTPS URLs already present in SafeStride, flagged honestly as `needs_review` / `human_verified: false` / `is_published: false`. Added Python ETL adapter `etl/adapters/learning_content.py` (dry-run by default; opt-in env gate `SAFESTRIDE_ALLOW_CONTROLLED_FIRESTORE_LOAD=true`), `/api/learning` (with honest `firestore_live` vs `bundled_preview` vs `firestore_unavailable` reporting), and `MyLearningSection.tsx` inside `AwarenessPage`.
5. **Verification**: Added `tests/prompt39.test.ts`, `etl/tests/test_learning_etl.py`, and transactional SQL verification script `database/tests/day14_prompt39_verification.sql`. Live Supabase migration execution and live Firestore publication remain deferred pending project-owner review.

### Prompt 40 Extension: Multi-Channel Safety Communication and SafeRide Shared Mobility

**Development date:** December 22, 2026  
**Execution time:** Approximately 4 minutes (13:54:50Z–13:59Z)

Prompt 40 extended the existing SafeStride application while preserving migrations `001`–`007`, Prompt 39 deliverables, `SPECIFICATIONS (PROMPT_HISTORY).md`, existing authentication/database providers, and Gemini/Overpass defaults.

1. **Task A – WhatsApp and SMS External Emergency Communication**: Added pure validation and URL-building utilities (`src/lib/emergencyMessaging.ts`) and `src/features/sos/EmergencyChannelsPanel.tsx` integrated into `SosPage.tsx`. Personal Safety Mode now clearly distinguishes **automatic Email** alerts (existing Resend + live location link workflow for verified contacts) from **manual WhatsApp** (`https://wa.me/...`) and **manual SMS** (`sms:+...` with iOS/Android separator handling and copy-message fallback). International E.164-style numbers are validated without assuming email verification confirms phone ownership; short emergency codes (`110`, `112`, `116 016`) remain routed to direct `tel:` links. Messages exclude GPS coordinates and private sharing tokens, require explicit contact selection and confirmation before enabling external links, never claim delivery upon app launch, and remain disabled in Demonstration Mode.
2. **Task B – SafeRide Women-Focused Shared Mobility**: Added additive migration `database/migrations/008_saferide_shared_mobility.sql` defining four normalized tables (`saferide_profiles`, `saferide_rides`, `saferide_bookings`, `saferide_reports`), RLS policies, `anon`/`PUBLIC` privilege revocations, immutability and terminal-status triggers, partial unique index `uq_saferide_active_booking_per_passenger`, and six `SECURITY DEFINER` row-locked (`FOR UPDATE`) atomic functions (`fn_saferide_upsert_profile`, `fn_saferide_create_ride`, `fn_saferide_request_seat`, `fn_saferide_decide_booking`, `fn_saferide_cancel_booking`, `fn_saferide_update_ride_status`). Added `src/server/lib/saferideValidation.ts`, authenticated Express router `src/server/routes/saferide.ts` mounted at `/api/saferide`, and `src/features/saferide/SafeRidePage.tsx` wired into `App.tsx`, `DashboardShell.tsx`, and `DashboardPage.tsx`. Eligibility is explicitly labeled self-attested (not independently verified); no payments, commissions, commercial dispatch, private contact disclosures, or fake rides are included.
3. **Verification & Deferred Live Checks**:
   - TypeScript regression suite (`npx tsx --test tests/*.test.ts`): **99/99 passed, 0 failed** (11.03s), including 6 new Prompt 40 tests covering phone validation, safe URL encoding, demo isolation, concurrent 1-seat acceptance race handling (`200`/`409`), ownership/authorization guards, lifecycle transitions, migration `008` structure, and plain-language UI copy.
   - TypeScript lint (`tsc --noEmit`): **passed (0 errors)**.
   - Production build (`compile_applet`): **succeeded**.
   - Added rollback-safe SQL verification script `database/tests/day14_prompt40_saferide_verification.sql`.
   - **Deferred (no live Supabase credentials in container)**: Applying migration `008` and executing `day14_prompt40_saferide_verification.sql` against live Supabase PostgreSQL, plus live browser E2E testing on mobile/desktop against persisted auth sessions.
   - Comprehensive architecture, ERD, UML, data dictionary, and README reconciliation remain deferred until final documentation verification.

### Day 14 — Combined integration review (22 December 2026)

- Recorded AI Studio wall times: Prompt 39 — 8m 26s; Prompt 40 — 4m 29s; combined — 12m 55s. The 99/99 TypeScript tests and builds are the AI Studio results before independent hardening, not a post-patch live test result.
- Reviewed the two exported ZIPs against the committed personal-repository baseline. Preserved migrations 001–006, the original package lock, configuration documentation, prior reports and prompt-history document.
- Corrected the not-yet-applied migrations 007 and 008 before deployment: explicit authenticated privilege revocation, learning progress insertion restricted to validated server-side writes, nonrecursive SafeRide RLS predicates, parent-before-child booking locks, stale ride rejection, opt-out active-obligation guard, and report linkage checks. Both migrations are transactional. SQL verification now exercises the authenticated role and cross-user visibility; a second user is necessary for full cross-user evidence.
- Added no-store headers on new private API responses; distinguished available draft lessons from published material, preserved the historical 900-to-700 token ceiling evidence, and corrected the current 2048-token configuration comparison. SMS and WhatsApp remain manually sent and exclude automatically supplied location tokens. SafeRide reports are prototype records, not an actively monitored emergency service.
- Independent workspace checks: 22/22 ETL tests passed; streaming 4 passed, 1 skipped (PySpark/Java unavailable); 10 messaging helper assertions passed using Node 24; syntax checks for changed non-TSX modules passed. npm packages were not available in the offline cache, so the complete TypeScript regression suite, type check and production build must be rerun in the existing local project.
- Pending: apply corrected migrations 007 and 008 in Supabase; execute rollback-safe verification scripts; authenticated desktop/mobile integration, existing SOS email/link regression, and final documentation reconciliation. No live database changes, Firestore publication, or GitHub push were performed here. The learning curriculum remains a labelled draft preview pending independent review; SafeRide is an academic prototype with self-attested eligibility, not independently verified drivers or a deployed transport service.

## Day 14 — Prompt 41: Professor Feedback Revision (22 December 2026)

- Reorganized the authenticated workspace: top-level modules now appear in the top navigation; the sidebar contains features for the active module. The AI sidebar lists private saved prompts, permits explicit draft reuse and provides access to the full prompt manager and technical evaluation. SafeRide uses its own contextual navigation.
- Education now opens on the learning modules and makes persistent lesson progress visible in the main panel and sidebar. The existing Migration 007, authenticated completion endpoint, and verified/draft preview boundary remain unchanged.
- Added Migration 009 (private survivor safety plan checklist). Stored item identifiers are limited to the four predefined steps; no free text or GPS information is collected. Save and restore require explicit user actions. Owner-only Supabase RLS governs select, insert, update and delete. Quick Exit clears unsaved UI state, not deliberately saved records.
- Removed new demonstration SOS activation from the normal UI, retaining historical event management and backend isolation tests. Live activation still requires explicit consent; Resend alerts, revocation, mapping and manually initiated WhatsApp/SMS workflows are preserved. Assistant guidance and automated interpretation criteria now describe live consent and non-dispatch accurately.
- Runtime configuration restoration utility reuses existing private Codespaces server credentials for the same Supabase project without displaying values; local client credentials and deployment URLs are retained. The source and backup files must remain private and outside version control.
- Verification: three new static source-level feedback checks passed using Node. The full TypeScript, Vite, existing regression and live two-account RLS tests remain pending in the configured development environment; the isolated workspace could not install dependencies from its offline npm cache. Migration 009 has not been applied to live Supabase by this workspace.

---

## Day 14 — Private conversations, personal wellness and learning presentation (22 December 2026)

This follow-up supersedes earlier statements that all AI chats are ephemeral and that the user-facing PCOS tracker only uses fictional data. Unsaved chat is still session-only. Users may explicitly save a full conversation (all displayed questions, replies and references), reopen it from the AI module's left sidebar, and permanently delete the saved snapshot. Reusable saved prompts remain separate. Saving or reading a transcript invokes no Gemini calls. Saved records persist after Quick Exit or sign-out; users must knowingly opt in.

Personal wellness tracking now records only explicitly submitted self-reported observations in a separate owner-restricted PostgreSQL table, `private_wellness_logs`. The legacy `pcos_logs` sample-only table, its constraints and academic endpoint remain unchanged in purpose. Personal records begin empty, are never mixed with synthetic or public analytics, and are not submitted to Gemini or Firestore. This journal does not diagnose, predict or recommend treatment. No patient dataset is imported.

Learning modules retain their actual review status: bundled introductory lessons are available, with an unobtrusive informational notice and institutional sources; they are not described as independently reviewed or published verified resources until the review and publication steps are completed. Existing learning progress and consent controls remain intact.

Migration `010_saved_conversations_and_private_wellness.sql` adds two RLS-protected tables, without modifying applied migrations. Based on the previous observed 23 tables/278 columns plus migration 009 (1 table/3 columns), the expected post-010 DDL inventory is **26 tables and 298 columns** (24/281 + 2/17). Confirm this against the live database rather than treating it as live evidence.

Validation: 7/7 targeted Node tests passed (5 new checks, 2 earlier save-question checks). The full TypeScript compilation, production build, live migration, rollback SQL verification and authenticated browser tests remain to be executed in the user's VS Code/Supabase environment. No credentials, packages or provider configuration changed.

### Day 14 – Final Live Verification

- Migration 010 applied successfully.
- Live PostgreSQL inventory: 26 tables and 298 columns.
- Targeted automated tests: 7/7 passed.
- Full AI conversation saving verified.
- Private wellness record persistence verified.
- Educational progress persistence verified.
- Database verification script executed and inventory confirmed.

- Final production build: PASSED.

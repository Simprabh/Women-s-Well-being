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
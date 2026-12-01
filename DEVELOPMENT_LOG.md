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
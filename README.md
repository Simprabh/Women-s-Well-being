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
| Emergency SOS | Allows users to initiate emergency alerts and share their location with trusted contacts when implemented. |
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

The database was designed during Day 2 and successfully installed and connected to the application during Day 3.

| Database Component | Result |
|---|---:|
| Application tables | 12 |
| Database attributes | 129 |
| Database relationships | 12 |
| Tables with Row-Level Security | 12 |
| Security policies | 26 |
| Fictional records | 30 |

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

PostgreSQL currently supports user profile creation, retrieval, updating, data persistence and initial SQL analysis.

The remaining application modules will be connected to their respective database tables during subsequent development days.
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

The following database files were prepared during Day 2:

| File | Purpose |
|---|---|
| database/schema.sql | Defines the 12 application tables, relationships, constraints, indexes, functions and triggers. |
| database/security_policies.sql | Defines Row-Level Security policies and database access permissions. |
| database/seed_data.sql | Provides 30 fictional test records across the application tables. |
| database/showcase_queries.sql | Provides nine practical SQL demonstrations. |
| database/DATABASE_TESTING.md | Provides 17 planned database test cases. |

The SQL demonstrations include CRUD operations, joins, aggregate functions, subqueries, Common Table Expressions and transactions.

The generated scripts have undergone human review and corrective prompting but have not yet been executed against a live PostgreSQL database.

# Input and Output Data

| Module | Input Data | Output Data |
|---|---|---|
| Registration | Name, email and password | Account creation confirmation |
| Login | Email and password | Authentication result |
| Emergency SOS | SOS request and optional location | Alert and notification status |
| Emergency Contacts | Name, phone number and relationship | Saved emergency contacts |
| Self-Defence | Selected safety topic | Educational resources |
| PCOS Health | Symptoms and health records | Health summaries and trends |
| GBV Support | Location or support category | Relevant support resources |
| AI Assistant | User question | AI-generated response |
| AI Monitoring | Token usage and response time | Performance and cost reports |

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

During Day 2, I submitted six additional prompts to Google AI Studio to develop, review and improve the relational database design.

| Prompt | Execution Time |
|---|---:|
| Prompt 3 | 35 seconds |
| Prompt 4 | 77 seconds |
| Prompt 5 | 75 seconds |
| Prompt 6 | 105 seconds |
| Prompt 7 | 133 seconds |
| Prompt 8 | 348 seconds |
| Total | 773 seconds |

The total reported execution time for Day 2 was 12 minutes and 53 seconds.

Human review identified weaknesses in database normalization, data integrity, security, privacy, AI cost calculations and database testing. Corrective prompts were submitted to address these weaknesses.

To reduce unnecessary prompting, I consolidated the corrections identified across the five generated database files into one final corrective prompt.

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

# Development Roadmap

| Day | Development Activity |
|---|---|
| Day 1 | System planning, frontend development and documentation |
| Day 2 | Database schema, ERD, normalization and SQL scripts |
| Day 3 | Supabase PostgreSQL integration and authentication |
| Day 4 | Emergency contacts and SOS database functionality |
| Day 5 | Firebase Firestore integration and ETL workflow |
| Day 6 | PCOS data analysis and Gemini AI integration |
| Day 7 | Database testing, AI evaluation, security and token optimization |
| Day 8 | Final integration, documentation and presentation |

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

## Planned

### Day 4 – Emergency SOS and Emergency Contacts

- Emergency contact CRUD operations.
- Emergency contact ownership validation.
- SOS event creation and management.
- Simulated emergency notifications.
- SOS event status management.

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

Although Supabase authentication and PostgreSQL integration are operational, the application is not yet ready for production deployment.

The Emergency SOS module remains in Demonstration Mode and does not contact emergency services or dispatch real emergency notifications.

The emergency contact and SOS application interfaces have not yet been connected to their respective PostgreSQL tables.

Firebase Firestore, Gemini AI and live ETL pipelines have not yet been integrated.

PCOS records, GBV statistical observations and AI monitoring records currently consist of fictional demonstration data.

Actual AI token consumption and financial expenditure have not yet been measured.

Initial database security tests have been successful. However, comprehensive database integrity, authentication and security testing remains incomplete.

The Quick Exit functionality does not erase browser history or router logs.

SafeStride is not intended to replace emergency services, healthcare professionals or qualified support organizations.

# Project Limitations

SafeStride is currently an academic prototype under development.

Although Supabase authentication and PostgreSQL integration are operational, the application is not yet ready for production deployment.

The Emergency SOS module remains in Demonstration Mode and does not contact emergency services or dispatch real emergency notifications.

The emergency contact and SOS application interfaces have not yet been connected to their respective PostgreSQL tables.

Firebase Firestore, Gemini AI and live ETL pipelines have not yet been integrated.

PCOS records, GBV statistical observations and AI monitoring records currently consist of fictional demonstration data.

Actual AI token consumption and financial expenditure have not yet been measured.

Initial database security tests have been successful. However, comprehensive database integrity, authentication and security testing remains incomplete.

The Quick Exit functionality does not erase browser history or router logs.

SafeStride is not intended to replace emergency services, healthcare professionals or qualified support organizations.
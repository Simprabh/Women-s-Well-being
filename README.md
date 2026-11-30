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

PostgreSQL will serve as the primary database for SafeStride. It will store structured data in tables consisting of rows and columns.

Primary keys and foreign keys will establish relationships between tables and maintain data integrity.

Proposed data includes:

- User profiles
- Emergency contacts
- SOS events
- SOS notifications
- PCOS symptom records
- GBV statistical datasets
- AI usage records
- AI evaluation results
- ETL processing logs

PostgreSQL will also support SQL queries, data analysis, transactions and database security.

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

# Proposed Database Relationships

| Entity 1 | Entity 2 | Relationship |
|---|---|---|
| Users | Emergency Contacts | One-to-Many |
| Users | SOS Events | One-to-Many |
| Users | PCOS Logs | One-to-Many |
| SOS Events | SOS Notifications | One-to-Many |
| Emergency Contacts | SOS Notifications | One-to-Many |

The detailed database schema, entity relationship diagram, data dictionary and normalization process will be developed during Day 2.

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

### Completed

- Initial system planning.
- Frontend architecture.
- Landing page and dashboard design.
- Registration and login interface.
- Main application module interfaces.
- Basic client-side email validation testing.
- Initial AI output review and corrective prompting.
- GitHub repository integration.
- Successful upload to the Timothy branch.

### Planned

- PostgreSQL database implementation.
- Database schema and relationships.
- Live user authentication.
- Firebase Firestore integration.
- ETL implementation.
- SQL queries and data analysis.
- Live AI assistant integration.
- AI performance and token usage measurement.
- Comprehensive security and functionality testing.

# Project Limitations

SafeStride is currently an academic prototype under development.

The emergency SOS interface does not currently contact emergency services or send live emergency notifications.

Database integrations, live authentication and AI services are not yet operational. A comprehensive security audit has not yet been completed.

# Project Documentation

The following documentation will be maintained throughout development: (I will upload them momentarily as I work through the project)

- DEVELOPMENT_LOG.md
- SPECIFICATIONS (PROMPT_HISTORY).md
- AI_EVALUATION.md
- SYSTEM_ARCHITECTURE.md
- DATA_PIPELINE.md
- DATABASE_DESIGN.md
- DATA_DICTIONARY.md



# SafeStride – System Architecture
## Project Information
- Project: Women's Safety and Well-being
- Application: SafeStride
- Development Platform: Google AI Studio
# 1. System Architecture Overview
I selected a three-tier system architecture for SafeStride. This architecture separates the user interface, application logic and database management into three different layers.
The purpose of this architecture is to make the application easier to develop, maintain, test and secure.
## 1.1 Presentation Layer (Frontend)
The presentation layer is the part of the application that users interact with directly.
The technologies selected for this layer are:
- React
- TypeScript
- Tailwind CSS
This layer is responsible for:
- Displaying the application interfaces.
- Collecting user input.
- Displaying educational resources.
- Providing navigation between application modules.
- Displaying information retrieved from the databases.
- Displaying AI-generated responses.
## 1.2 Application Layer (Backend)
The application layer will be developed using Node.js and Express.js.
It will act as an intermediary between the frontend, databases and external services.
This layer will be responsible for:
- Processing user requests.
- Validating input data.
- Managing database requests.
- Verifying user authentication.
- Managing access permissions.
- Communicating with the Gemini API.
- Processing application logic.
- Handling errors.
## 1.3 Data Layer (Databases)
I selected two database technologies for SafeStride:
- PostgreSQL through Supabase.
- Firebase Firestore.
PostgreSQL will serve as the primary relational database, while Firebase Firestore will serve as a complementary NoSQL database.
# 2. Proposed System Architecture Diagram
```mermaid
flowchart TD
    A[SafeStride User] <--> B[Presentation Layer - React and TypeScript]
    B <--> C[Application Layer - Node.js and Express]
    C <--> D[Supabase Authentication]
    C <--> E[(PostgreSQL)]
    C <--> F[(Firebase Firestore)]
    C <--> G[Gemini API]
    H[External Data Sources] --> I[ETL Pipeline]
    I --> E
    I --> F
```
# 3. Database Architecture
## 3.1 PostgreSQL
PostgreSQL will be responsible for storing structured and logically related data.
The database will use tables, rows, columns, primary keys and foreign keys.
| Proposed Table | Purpose |
|---|---|
| User Profiles | Store user profile information |
| Emergency Contacts | Store trusted emergency contacts |
| SOS Events | Record emergency requests |
| SOS Notifications | Record notification status |
| PCOS Logs | Store consented symptom records |
| GBV Statistics | Store public statistical data |
| AI Usage | Record AI performance and token consumption |
| AI Evaluation | Store AI evaluation results |
| ETL Logs | Record data processing activities |
I selected PostgreSQL because it supports:
- Relational database management.
- Primary and foreign keys.
- Data integrity.
- SQL queries.
- Database normalization.
- Transactions.
- Data analysis.
- Row-level security.
The detailed database schema will be developed during Day 2.
## 3.2 Firebase Firestore
Firebase Firestore is a NoSQL document database that stores information in collections and documents.
It will primarily store public educational resources that may have different structures.
| Proposed Collection | Purpose |
|---|---|
| Self-Defence | Store self-defence educational resources |
| Education | Store educational articles |
| PCOS Resources | Store public PCOS educational information |
| Awareness | Store public awareness materials |
| GBV Support | Store public support organization information |
| FAQs | Store frequently asked questions |
I selected Firestore because it provides a flexible document structure for storing different types of educational content.
Private user information will not be stored in Firestore.
## 3.3 Comparison of Database Technologies
| Feature | PostgreSQL | Firebase Firestore |
|---|---|---|
| Database type | Relational | NoSQL |
| Storage structure | Tables, rows and columns | Collections and documents |
| Schema | Defined schema | Flexible document structure |
| Relationships | Primary and foreign keys | Document references |
| Query method | SQL | Firestore queries |
| Main purpose | Structured application data | Public educational content |
| Role in SafeStride | Primary database | Complementary database |
## 3.4 Polyglot Persistence
The use of multiple database technologies within one application is known as polyglot persistence.
Although PostgreSQL can also store flexible educational content, I selected two database technologies to demonstrate the practical application of both relational and non-relational databases.
However, using two databases introduces additional complexity in terms of integration, security and maintenance.
# 4. Proposed Database Relationships
| Entity 1 | Entity 2 | Relationship |
|---|---|---|
| Users | Emergency Contacts | One-to-Many |
| Users | SOS Events | One-to-Many |
| Users | PCOS Logs | One-to-Many |
| SOS Events | SOS Notifications | One-to-Many |
| Emergency Contacts | SOS Notifications | One-to-Many |
For example, one user can have multiple emergency contacts, but each emergency contact record belongs to one user.
Similarly, one user can record multiple PCOS symptom records.
The detailed Entity Relationship Diagram, primary keys, foreign keys and normalization process will be developed during Day 2.
# 5. Authentication Architecture
Supabase Authentication will be used to manage user registration and login.
The proposed authentication process is:
```mermaid
flowchart TD
    A[User Enters Email and Password] --> B[SafeStride Frontend]
    B --> C[Backend]
    C --> D[Supabase Authentication]
    D --> E{Valid Credentials?}
    E -->|Yes| F[Authenticated Session]
    E -->|No| G[Error Message]
    F --> H[User Dashboard]
```
Supabase Authentication will manage user credentials. Passwords will not be stored directly in the SafeStride user profile table.
Supabase authentication does not automatically provide access to Firebase Firestore.
The proposed approach is to manage Firestore access through the backend using appropriate permissions and server-side credentials.
# 6. Input and Output Data
| Application Module | Input | Output |
|---|---|---|
| Registration | Name, email and password | Account creation confirmation |
| Login | Email and password | Authentication result |
| Emergency SOS | Emergency request and optional location | Emergency notification status |
| Emergency Contacts | Name, phone number and relationship | Saved emergency contacts |
| Self-Defence | Selected educational topic | Self-defence resources |
| Education | Selected topic | Educational information |
| PCOS Health | Symptoms and dates | Health summaries and trends |
| GBV Support | Location or support category | Relevant support resources |
| AI Assistant | User question | AI-generated response |
| AI Evaluation | Performance and evaluation data | AI evaluation reports |
# 7. AI Integration Architecture
The Gemini API will be integrated during Day 6.
The AI assistant will communicate with the backend to process user questions and retrieve relevant educational information.
```mermaid
flowchart TD
    A[User Question] --> B[SafeStride Frontend]
    B --> C[Backend Processing]
    C --> D[Retrieve Relevant Information]
    D --> E[Gemini API]
    E --> F[AI-Generated Response]
    F --> G[Backend Processing]
    G --> H[Display Response to User]
    G --> I[(AI Usage Records)]
```
The AI assistant will provide educational information and will not replace healthcare professionals, emergency services or qualified support organizations.
Sensitive AI conversations will not be stored by default.
# 8. Data Integration
SafeStride will use an ETL process to collect, clean, validate and store relevant public datasets and educational resources.
Structured statistical data will be stored in PostgreSQL, while flexible public educational resources will be stored in Firestore.
The detailed ETL workflow and application data pipelines will be documented separately in DATA_PIPELINE.md.
# 9. System Security
The proposed system architecture will incorporate the following security measures:
- Secure user authentication.
- Row-level security in PostgreSQL.
- Database access restrictions.
- Input validation.
- Secure management of API credentials.
- User consent for location sharing.
- Protection of personal health information.
- Data minimization.
- Use of fictional data during prototype testing.
The quick-exit button does not erase browser history.
The emergency SOS feature will remain in demonstration mode until real notification services have been properly integrated and verified.
# 10. Current Implementation Status
| System Component | Status |
|---|---|
| Three-tier architecture planning | Completed |
| Frontend interfaces | Completed |
| Backend structure | Initial structure created |
| PostgreSQL database design | Planned |
| PostgreSQL connection | Pending |
| Supabase Authentication | Pending |
| Firebase Firestore connection | Pending |
| Gemini API integration | Pending |
| ETL pipeline | Pending |
| Comprehensive security testing | Pending |
The current architecture represents the proposed design of SafeStride. Database connections, authentication and external service integrations will be implemented during the remaining development days.

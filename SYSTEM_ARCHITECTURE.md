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
# Day 4 – Emergency Contact and SOS System Architecture

**Date:** December 2, 2026

## 1. Architecture Overview

During Day 4, I extended the existing three-tier system architecture to support persistent emergency contact management and atomic Demonstration Mode SOS functionality.

The original technology stack and system architecture were preserved.

| Architecture Layer | Technology | Day 4 Functionality |
|---|---|---|
| Presentation layer | React and TypeScript | Emergency contact management, SOS interface and historical event display |
| Application layer | Node.js and Express | Authentication, input validation, API endpoints and database requests |
| Data layer | PostgreSQL via Supabase | Contact storage, SOS events, simulated notifications and transaction processing |
| Authentication service | Supabase Auth | User identity verification and session management |

## 2. Emergency Contact Architecture

Emergency contact management follows the existing three-tier architecture.

The frontend collects contact information and sends authenticated requests to the backend.

The backend verifies the user's identity, validates the submitted information and performs the appropriate PostgreSQL operation.

PostgreSQL applies database constraints and Row-Level Security policies before returning the requested result.

```mermaid
flowchart TD
    A[Authenticated User] --> B[React Emergency Contact Interface]
    B --> C[Express API]
    C --> D[Authentication Middleware]
    D --> E[Input Validation]
    E --> F[(PostgreSQL Emergency Contacts)]
    F --> G[Database Constraints and RLS]
    G --> H[API Response]
    H --> I[Updated Contact Interface]
```

## 3. Atomic SOS Architecture

The SOS functionality uses a PostgreSQL Remote Procedure Call to create an SOS event and its associated simulated notifications within one database transaction.

```mermaid
flowchart TD
    A[Authenticated User] --> B[SOS DEMO Button]
    B --> C[Express SOS Endpoint]
    C --> D[Authentication Middleware]
    D --> E[Request Validation]
    E --> F[PostgreSQL RPC]
    F --> G[Transaction-Level Advisory Lock]
    G --> H{Existing Active SOS?}
    H -->|Yes| I[Reject Duplicate Request]
    H -->|No| J[Create SOS Event]
    J --> K[Retrieve Active Emergency Contacts]
    K --> L[Create Simulated Notifications]
    L --> M{Transaction Successful?}
    M -->|Yes| N[Commit Transaction]
    M -->|No| O[Roll Back Transaction]
    N --> P[Return Event ID and Notification Count]
    P --> Q[Update SOS Interface]
    I --> R[Display Error Message]
    O --> R
```

The application does not create SOS events and notifications through separate database requests.

The atomic function ensures that if notification insertion fails, the associated SOS event is not retained.

## 4. Backend API Architecture

The following authenticated API endpoints were implemented during Day 4:

| HTTP Method | API Endpoint | Functionality |
|---|---|---|
| GET | /api/contacts | Retrieves emergency contacts |
| POST | /api/contacts | Creates an emergency contact |
| PATCH | /api/contacts/:id | Updates an emergency contact |
| DELETE | /api/contacts/:id | Deletes an emergency contact |
| GET | /api/sos/events | Retrieves SOS event history |
| POST | /api/sos/trigger | Creates an atomic demonstration SOS event |
| PATCH | /api/sos/events/:id | Resolves or cancels an SOS event |

All seven endpoints require authentication.

The backend uses the verified user's authentication token to perform user-specific database operations.

## 5. SOS Lifecycle Architecture

The SOS lifecycle is managed through the application interface, backend API and PostgreSQL database trigger.

```mermaid
flowchart TD
    A[Create Demonstration SOS] --> B[Active SOS Event]
    B --> C[Mark as Resolved]
    B --> D[Cancel SOS]
    C --> E[Resolved Event]
    D --> F[Cancelled Event]
    E --> G[SOS History]
    F --> G
```

Resolved and cancelled SOS events are terminal states.

The PostgreSQL lifecycle trigger prevents invalid status transitions and protects historical timestamps.

## 6. Database Components

The following PostgreSQL components support the Day 4 architecture:

| Component | Architectural Role |
|---|---|
| emergency_contacts | Stores user-specific emergency contact information |
| sos_events | Stores demonstration SOS events and their lifecycle status |
| sos_notifications | Stores simulated notifications associated with SOS events |
| fn_trigger_demo_sos | Processes atomic SOS creation |
| fn_enforce_sos_status_transition | Enforces lifecycle integrity and timestamp protection |
| uq_sos_events_one_active_per_user | Prevents multiple active SOS events per user |
| trg_sos_events_status_transition | Applies lifecycle checks during database updates |

The existing database tables, attributes and relationships were preserved.

## 7. Authentication and Security Architecture

The Day 4 architecture maintains the existing Supabase authentication and PostgreSQL security controls.

The implemented security measures include:

- Authentication middleware for protected API endpoints.
- User identity verification through authentication tokens.
- Server-side input validation.
- User-scoped database requests.
- PostgreSQL Row-Level Security.
- Foreign key and composite foreign key ownership restrictions.
- Anonymous RPC execution restrictions.
- Database-level lifecycle and timestamp protection.

The backend does not require a Supabase service role credential for emergency contact and SOS operations.

Direct PostgREST permissions still permit certain authenticated operations outside the atomic RPC function. Further database access hardening is scheduled for Day 7.

## 8. Error Handling

| Scenario | System Behaviour |
|---|---|
| Missing or invalid authentication | Rejects the request with HTTP 401 |
| Invalid contact information | Rejects the submitted information |
| Existing active SOS event | Rejects duplicate SOS creation |
| Required PostgreSQL RPC unavailable | Returns HTTP 503 |
| Failed notification insertion | Rolls back the SOS transaction |
| Invalid SOS lifecycle transition | Rejects the database update |
| Unauthorized database access | Applies database permission and RLS restrictions |

The HTTP 503 behaviour was implemented but was not independently tested against a database with the RPC function missing.

## 9. Demonstration Mode Architecture

The emergency SOS functionality operates exclusively in Demonstration Mode.

The system generates database notification records rather than dispatching actual emergency communications.

| Component | Current Implementation |
|---|---|
| Emergency alerts | Simulated only |
| Notification channel | demo_preview |
| Notification delivery status | simulated |
| GPS collection | Not implemented |
| SMS delivery | Not implemented |
| Email delivery | Not implemented |
| Emergency service integration | Not implemented |

This approach allows the project to demonstrate relational database functionality without generating real emergency alerts or collecting unnecessary sensitive location information.

## 10. Architecture Verification and Conclusion

The Day 4 architecture was evaluated through manual application testing and practical PostgreSQL testing.

The testing demonstrated emergency contact CRUD operations, persistent database storage, simulated notification generation, SOS lifecycle management, cascading deletion, user-level read isolation and atomic transaction rollback.

The original three-tier architecture remains unchanged.

Firebase Firestore integration, external ETL processing, PCOS data management and Gemini AI integration remain scheduled for subsequent development days.

The current architecture is suitable for continued academic development within Demonstration Mode. Comprehensive security and simultaneous concurrency testing remain outstanding before any production deployment.

---

# Day 10 – Functional safety architecture addendum

```mermaid
flowchart TD
  U[Authenticated React user] --> A[Express safety API]
  U --> G[Consented browser GPS]
  G --> A
  A --> P[(Supabase PostgreSQL)]
  A --> R[Resend email]
  R --> C[Verified trusted contact]
  C --> S[Temporary recipient access API]
  S --> P
  S --> M[Leaflet live map]
  U --> M
  X[Synthetic Python producer] --> Y[PySpark Structured Streaming]
  Y --> Z[Aggregate JSON metrics]
  Z --> A
```

The diagram is a logical summary, not an exhaustive deployment topology. Existing Firebase Firestore and Gemini integrations remain separate. The recipient API checks authorization and lifecycle; the new direct SOS link does not require a second OTP. Nearby service lookup uses Overpass; map tiles are supplied by OpenStreetMap. External map requests may reveal the viewed area to the provider. The synthetic stream is isolated from operational location data.

The Day 10 checkpoint is an academic functional safety prototype, not an emergency dispatch service. Demonstration Mode remains simulated. Personal Safety Mode uses explicit location consent, browser GPS and Resend email to eligible verified contacts. The recipient can open the temporary SOS link without a second OTP; initial contact onboarding still requires consent and a verification code. Anyone holding a valid direct link may access the shared location until expiry or revocation, so it must remain private. Resolution-based revocation was manually verified. Browser tracking is not guaranteed in the background. Resend's test sender is limited to the account email; a verified sending domain and independent delivery testing are required for wider use. Codespaces is temporary hosting, not a production deployment.

---

# Prompt 38 – Final Consolidated System Architecture

```mermaid
flowchart TD
    User["Authenticated / Public Browser"] -->|"HTTPS + Bearer JWT or Share Token"| Frontend["React + TypeScript + Tailwind SPA"]
    Frontend -->|"Leaflet Map Tiles"| OSM["OpenStreetMap Tile Server"]
    Frontend -->|"/api/* (13 Express Routers)"| Backend["Node.js + Express (server.ts)"]
    Backend -->|"JWT Validation"| Auth["Supabase Auth"]
    Backend -->|"RLS + Guarded RPCs"| PG[("PostgreSQL: 17 Tables, 218 Cols")]
    Backend -->|"Strict TLS + Restricted Login"| MonRPC["fn_record_ai_monitoring RPC"]
    MonRPC --> PG
    Backend -->|"Read-Only IAM (Admin SDK)"| FS[("Cloud Firestore: 5 Collections, 20 Indexes")]
    Backend -->|"Grounded Educational Prompts"| Gemini["Google Gemini API"]
    Backend -->|"Onboarding & SOS Emails"| Resend["Resend API"]
    Backend -->|"Safety Facilities Proxy"| Overpass["Overpass API"]
    Raw["World Bank, UNODC, PCOS, JSONs"] --> ETL["Python + Pandas + Openpyxl ETL"]
    ETL -->|"Approved World Bank: 1,204 Rows"| PG
    Spark["Synthetic Berlin Producer -> PySpark Streaming"] -->|"latest_metrics.json (/api/streaming/summary)"| Backend
```

**Prompt 38 Workspace vs. Commit `708d724` Note:** Local `geminiClient.ts` (`gemini-3.1-flash-lite`, `700` maxOutputTokens, `15000` ms) and `nearbySafetyServices.ts` (`overpass-api.de`, `8000` ms) reflect pre-`708d724` defaults, whereas externally reported VS Code/Codespaces commit `708d724` verified `gemini-3.5-flash-lite` (`2048` tokens, `30000` ms, no custom User-Agent) and `ovp.dresel.systems` (`15s`/`20s`, returning HTTP 200 and 30 Heidelberg POIs). Full architecture, polyglot boundary, and module I/O matrix are detailed in `FINAL_TECHNICAL_REPORT.md` (§6–§8).

---

## Day 14 — Private persistence extension

```mermaid
flowchart LR
  A["Authenticated AI workspace"] -->|"Explicit full-chat save or reopen"| B["Express saved-conversations API"]
  C["Private wellness journal"] -->|"Explicit submit, retrieve or delete"| D["Express private-wellness API"]
  B --> E["PostgreSQL saved_ai_conversations"]
  D --> F["PostgreSQL private_wellness_logs"]
  G["Legacy academic synthetic API"] --> H["PostgreSQL pcos_logs"]
  I["AI question submission"] --> J["Existing Gemini and verified Firestore RAG"]
```

Owner-scoped Supabase JWT and RLS guard each private operation. Saving/reopening snapshots is separate from AI generation and monitoring; personal wellness values never flow to Firestore, Gemini or public GBV analytics. Learning retains its actual bundled introductory review status.

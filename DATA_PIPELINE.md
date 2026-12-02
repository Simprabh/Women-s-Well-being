# SafeStride – Data Pipeline and ETL Workflow
## Project Information
- Project: Women's Safety and Well-being
- Application: SafeStride
- Development Platform: Google AI Studio
# 1. Data Pipeline Overview
The SafeStride data pipeline describes how data moves from its original source through the application to its final destination.
I identified two main sources of data:
- Internal data generated through user interactions with the application.
- External data collected from public datasets and credible organizations.
The data will be processed, validated and stored in PostgreSQL or Firebase Firestore depending on its structure and purpose.
# 2. Data Sources
## 2.1 Internal Data Sources
Internal data will be generated through interactions between users and SafeStride.
| Data Source | Data Generated | Proposed Destination |
|---|---|---|
| Registration | User profile information | PostgreSQL |
| Emergency contacts | Contact details | PostgreSQL |
| Emergency SOS | Emergency event records | PostgreSQL |
| PCOS symptom tracker | Symptoms and dates | PostgreSQL |
| AI assistant | Token usage and response time | PostgreSQL |
| AI evaluation | Evaluation results | PostgreSQL |
Passwords will be managed through Supabase Authentication.
Sensitive AI conversations and precise locations will not be stored by default.
## 2.2 External Data Sources
External data will be collected from credible and authorized sources.
| Proposed Source | Type of Data | Proposed Destination |
|---|---|---|
| UN Women | Gender-based violence statistics | PostgreSQL |
| World Health Organization | Public health information | Firestore |
| Official statistical databases | Public statistical datasets | PostgreSQL |
| Health organizations | PCOS educational information | Firestore |
| Support organizations | Public support resources | Firestore |
The specific datasets, source references and permissions will be verified before importing the data.
# 3. ETL Workflow
ETL stands for Extract, Transform and Load.
I intend to use ETL to prepare external data before storing it in the SafeStride databases.
## 3.1 Extract
Extraction involves collecting data from external sources.
The proposed data formats include:
- CSV files
- JSON files
- Public educational resources
- Authorized public APIs
## 3.2 Transform
Transformation involves cleaning and preparing the extracted data.
The proposed activities include:
- Removing duplicate records.
- Identifying and handling missing values.
- Correcting inconsistent data formats.
- Standardizing column names.
- Validating data types.
- Checking data quality.
- Removing unnecessary personal information.
- Organizing data into appropriate structures.
Python and Pandas will be used for the proposed data cleaning and transformation process.
## 3.3 Load
Loading involves transferring the processed data into the appropriate database.
Structured statistical datasets will be loaded into PostgreSQL.
Flexible public educational resources will be loaded into Firebase Firestore.
# 4. Proposed ETL Diagram
```mermaid
flowchart TD
    A[External Data Sources] --> B[Extract Data]
    B --> C[Raw CSV and JSON Data]
    C --> D[Transform and Clean Data]
    D --> E[Validate Data]
    E --> F{Data Type}
    F -->|Structured Statistical Data| G[(PostgreSQL)]
    F -->|Public Educational Content| H[(Firebase Firestore)]
    G --> I[SQL Queries and Analysis]
    H --> J[Educational Resources]
    I --> K[SafeStride Application]
    J --> K
```
# 5. Application Data Pipeline
Unlike the external ETL process, the application data pipeline will process information generated through user interactions.
```mermaid
flowchart TD
    A[User Input] --> B[React Frontend]
    B --> C[Node.js Backend]
    C --> D[Data Validation]
    D --> E[Database Storage or Retrieval]
    E --> F[Data Processing]
    F --> G[Application Output]
```
## 5.1 Registration Data Pipeline
| Stage | Activity |
|---|---|
| Input | User enters name, email and password |
| Validation | Application checks the information |
| Processing | Supabase Authentication processes registration |
| Storage | User profile information is stored in PostgreSQL |
| Output | Account creation confirmation or error message |
## 5.2 PCOS Data Pipeline
| Stage | Activity |
|---|---|
| Input | User records symptoms and dates |
| Validation | Application checks the submitted information |
| Processing | Backend processes the validated information |
| Storage | Consented symptom records are stored in PostgreSQL |
| Analysis | SQL queries retrieve and summarize records |
| Output | User views symptom summaries and trends |
The symptom tracker will use fictional data during prototype testing.
## 5.3 Emergency SOS Data Pipeline
| Stage | Activity |
|---|---|
| Input | User activates the SOS button |
| Processing | Backend processes the emergency request |
| Retrieval | Emergency contacts are retrieved from PostgreSQL |
| Storage | An SOS event record is created |
| Output | Demonstration notification status is displayed |
The SOS feature will remain in demonstration mode until real notification services have been integrated and verified.
## 5.4 Educational Resources Data Pipeline
| Stage | Activity |
|---|---|
| Input | User selects an educational topic |
| Processing | Backend processes the request |
| Retrieval | Relevant documents are retrieved from Firestore |
| Output | Educational resources are displayed |
## 5.5 AI Assistant Data Pipeline
| Stage | Activity |
|---|---|
| Input | User submits a question |
| Processing | Backend validates and prepares the request |
| Retrieval | Relevant educational information is retrieved |
| AI Processing | Gemini API generates a response |
| Monitoring | Available token usage and response time are recorded |
| Output | AI-generated response is displayed |
Sensitive conversations will not be stored by default.
# 6. Data Quality Management
Before loading external data into the databases, I will evaluate its quality.
| Quality Criterion | Purpose |
|---|---|
| Accuracy | Ensure the information is correct |
| Completeness | Identify missing information |
| Consistency | Ensure data follows consistent formats |
| Validity | Ensure data meets the required rules |
| Uniqueness | Identify duplicate records |
| Timeliness | Ensure information is sufficiently up to date |
# 7. ETL Monitoring
I intend to maintain ETL processing records in PostgreSQL.
The proposed records will include:
- Data source
- Processing date
- Number of extracted records
- Number of successfully loaded records
- Number of rejected records
- Processing duration
- Processing status
- Error information
These records will help me identify data quality issues and monitor the effectiveness of the ETL process.
# 8. Data Privacy and Security
The following measures will be considered when developing the data pipeline:
- Collecting only necessary information.
- Using authorized external data sources.
- Protecting sensitive user information.
- Validating data before database storage.
- Restricting database access.
- Using fictional data during prototype testing.
- Avoiding unnecessary disclosure of personal information to AI services.
# 9. Current Development Status
| Activity | Status |
|---|---|
| Identification of data requirements | Completed |
| Identification of proposed data sources | Completed |
| ETL workflow planning | Completed |
| Application data pipeline planning | Completed |
| External dataset selection and verification | Pending |
| Python and Pandas implementation | Pending |
| PostgreSQL integration | Pending |
| Firestore integration | Pending |
| ETL monitoring implementation | Pending |
| Data quality testing | Pending |
The data pipeline and ETL workflow are currently at the planning stage.
The detailed database design will be developed during Day 2, while the ETL implementation is scheduled for Day 5.
# Day 4 – Emergency Contact and SOS Data Pipeline

**Date:** December 2, 2026

## 1. Overview

During Day 4, I implemented the internal application data pipeline for emergency contact management and Demonstration Mode SOS functionality.

The pipeline connects the React frontend, Node.js and Express backend, Supabase Authentication and PostgreSQL database.

The implemented pipeline supports data collection, validation, processing, storage, retrieval and presentation.

## 2. Data Sources

| Data Source | Data Collected | Purpose |
|---|---|---|
| Authenticated user | Emergency contact information | Contact management |
| Supabase Authentication | Verified user identity | Authentication and ownership verification |
| SOS interface | Demonstration SOS request | SOS event creation |
| PostgreSQL emergency_contacts | Active emergency contacts | Simulated notification generation |
| SOS management interface | Requested event status | SOS resolution or cancellation |
| PostgreSQL sos_events | Historical SOS records | Event history retrieval |
| PostgreSQL sos_notifications | Simulated notification records | Notification history retrieval |

All emergency contact and SOS testing was conducted using fictional information.

## 3. Emergency Contact Data Pipeline

The emergency contact pipeline processes user-submitted information through the frontend, backend and PostgreSQL database.

```mermaid
flowchart TD
    A[User Enters Contact Information] --> B[Frontend Validation]
    B --> C[Authenticated API Request]
    C --> D[Backend Validation]
    D --> E[PostgreSQL CRUD Operation]
    E --> F[Database Constraints and RLS]
    F --> G[Return Database Result]
    G --> H[Updated Emergency Contact Interface]
```

### Input Data

| Attribute | Description |
|---|---|
| contact_name | Name of the emergency contact |
| relationship | Relationship between the user and contact |
| phone_number | Contact telephone number |
| email | Optional contact email address |
| priority_order | Contact priority from 1 to 5 |
| is_active | Indicates whether the contact is active |

### Data Processing

The backend verifies authentication, validates submitted information and performs the appropriate database operation.

PostgreSQL applies ownership restrictions, uniqueness constraints, foreign keys and Row-Level Security policies.

### Output Data

- Saved emergency contact records.
- Updated contact information.
- Number of active contacts.
- Available contact slots.
- Success and error messages.

## 4. Atomic SOS Data Pipeline

The SOS pipeline processes a demonstration request and generates simulated notification records for active emergency contacts.

```mermaid
flowchart TD
    A[User Presses SOS DEMO] --> B[Authenticated API Request]
    B --> C[Backend Request Validation]
    C --> D[PostgreSQL RPC Function]
    D --> E[Acquire Transaction Lock]
    E --> F[Check Existing Active SOS]
    F --> G[Create SOS Event]
    G --> H[Retrieve Active Contacts]
    H --> I[Generate Simulated Notifications]
    I --> J{Transaction Successful?}
    J -->|Yes| K[Commit Transaction]
    J -->|No| L[Roll Back Transaction]
    K --> M[Return Event ID and Notification Count]
    M --> N[Display SOS Confirmation]
    L --> O[Display Error Message]
```

The pipeline uses the fn_trigger_demo_sos PostgreSQL function.

SOS event creation and simulated notification generation occur within a single database transaction.

If any database operation fails, the transaction is rolled back.

### Input Data

| Input | Source |
|---|---|
| Authenticated user identity | Supabase Authentication |
| SOS request | React frontend |
| Demonstration area label | Validated application request |
| Active emergency contacts | PostgreSQL emergency_contacts table |

### Output Data

| Output | Description |
|---|---|
| SOS event identifier | Unique identifier for the created event |
| Triggered timestamp | Time when the SOS event was created |
| Event status | Active demonstration event |
| Notification count | Number of simulated notifications generated |
| Notification channel | demo_preview |
| Delivery status | simulated |

No GPS coordinates are collected, and no real emergency communications are dispatched.

## 5. SOS Lifecycle Data Pipeline

The SOS lifecycle pipeline allows authenticated users to resolve or cancel an active SOS event.

```mermaid
flowchart TD
    A[User Selects Resolve or Cancel] --> B[Authenticated API Request]
    B --> C[Backend Validation]
    C --> D[PostgreSQL Update]
    D --> E[SOS Lifecycle Trigger]
    E --> F{Valid Status Transition?}
    F -->|Yes| G[Save Updated Status and Timestamp]
    F -->|No| H[Reject Update]
    G --> I[Return Updated Event]
    I --> J[Display Updated SOS History]
    H --> K[Display Error Message]
```

The database trigger prevents invalid lifecycle transitions and protects historical timestamps.

Resolved and cancelled events cannot be reactivated through an update.

## 6. SOS History Retrieval Pipeline

Historical SOS information is retrieved from the sos_events and sos_notifications tables.

The pipeline uses existing relational database relationships to associate SOS events with their simulated notification records.

| Processing Stage | Description |
|---|---|
| Authentication | Verifies the requesting user |
| Data retrieval | Retrieves the user's SOS events and associated notifications |
| Ownership validation | Applies existing Row-Level Security policies |
| Data organization | Organizes historical events for presentation |
| Application output | Displays event status, timestamps and simulated notification information |

The backend retrieves up to 25 recent SOS events.

Deleting an emergency contact removes associated historical notification records through cascading deletion, while the related SOS events remain stored.

## 7. Data Quality and Validation

| Data Quality Control | Implementation |
|---|---|
| Completeness | Required contact information must be provided |
| Validity | Contact information and demonstration area labels are validated |
| Uniqueness | Contact priority positions must be unique for each user |
| Consistency | Database constraints and lifecycle triggers maintain valid records |
| Referential integrity | Foreign keys maintain relationships between records |
| Ownership | Authentication and Row-Level Security restrict user access |
| Transaction integrity | Atomic SOS creation prevents incomplete event records |
| Temporal integrity | Historical SOS timestamps are protected |

## 8. Pipeline Testing and Verification

I manually tested the internal data pipeline using fictional user accounts and emergency contact information.

| Pipeline Operation | Result |
|---|---|
| Emergency contact data collection | Passed |
| Contact creation and storage | Passed |
| Contact retrieval and updating | Passed |
| Contact activation and deactivation | Passed |
| Contact deletion | Passed |
| Data persistence after refresh | Passed |
| SOS event creation | Passed |
| Active contact selection | Passed |
| Inactive contact exclusion | Passed |
| Simulated notification generation | Passed |
| SOS resolution and cancellation | Passed |
| Historical data retrieval | Passed |
| Cascading deletion | Passed |
| User-specific data retrieval | Passed |
| Atomic transaction rollback | Passed |

During the atomic transaction test, I simulated a notification insertion failure.

The database retained its original four SOS events and seven simulated notifications following the rollback.

This demonstrated that the pipeline did not retain an incomplete SOS event when notification insertion failed.

## 9. Internal Data Pipeline and External ETL

The Day 4 internal data pipeline should be distinguished from the external ETL pipeline planned for Day 5.

| Comparison | Internal Application Data Pipeline | External ETL Pipeline |
|---|---|---|
| Data source | User input and existing application records | Authorized external datasets and public resources |
| Processing | Authentication, validation and database operations | Extraction, cleaning, transformation and loading |
| Destination | PostgreSQL | PostgreSQL and Firebase Firestore |
| Purpose | Operational application functionality | External data integration and analysis |
| Current status | Operational for implemented modules | Planned for Day 5 |

The successful implementation of the emergency contact and SOS data pipelines does not mean that the external ETL pipeline has been completed.

## 10. Data Privacy and Security

The Day 4 data pipeline incorporates the following privacy and security measures:

- Authenticated API requests.
- User identity verification.
- User-specific database operations.
- Server-side input validation.
- PostgreSQL Row-Level Security.
- Data minimization.
- Demonstration Mode restrictions.
- No collection of GPS coordinates.
- No dispatch of real emergency communications.

Direct PostgREST permissions still permit certain authenticated operations outside the atomic SOS function.

Further access restrictions and comprehensive security testing remain scheduled for Day 7.

## 11. Current Pipeline Status

| Data Pipeline | Status |
|---|---|
| User registration and authentication | Operational |
| User profile management | Operational |
| Emergency contact management | Operational |
| Atomic demonstration SOS creation | Operational |
| Simulated notification generation | Operational |
| SOS lifecycle management | Operational |
| SOS history retrieval | Operational |
| Firestore educational resources | Planned |
| External data extraction | Planned |
| External data transformation | Planned |
| External data loading | Planned |
| PCOS data management and analysis | Planned |
| Gemini AI processing | Planned |
| Actual AI token and cost monitoring | Planned |

## 12. Conclusion

Day 4 successfully established the internal data pipelines required for emergency contact management and Demonstration Mode SOS functionality.

The implementation demonstrated how data moves from the application frontend through backend validation and PostgreSQL processing before being returned to the user.

Practical testing demonstrated CRUD operations, persistent database storage, relational integrity, user-specific data retrieval and atomic transaction rollback.

The external ETL pipeline remains scheduled for Day 5, while comprehensive security and simultaneous concurrency testing remain outstanding.
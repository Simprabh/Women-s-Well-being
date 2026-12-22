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
# Day 5 – External ETL Pipeline and NoSQL Data Integration

**Implementation dates:** December 6–7, 2026

## 1. Overview

Day 5 extended the existing SafeStride internal application data pipeline by introducing an external Extract, Transform and Load (ETL) pipeline.

The external ETL pipeline supports the collection, processing, validation and controlled loading of external statistical datasets and public educational resources.

Python, Pandas and Openpyxl were used to process external datasets, while PostgreSQL and Firebase Firestore were used as complementary database technologies.

The existing internal application pipelines implemented during Days 1–4 were preserved.

## 2. External ETL Objectives

The main objectives of the external ETL pipeline are to:

- Extract data from external sources.
- Process CSV, JSON and Excel files.
- Identify missing values and duplicate records.
- Standardize statistical measurement units.
- Preserve demographic and geographical classifications.
- Maintain source information and data provenance.
- Validate database compatibility.
- Protect sensitive clinical information.
- Require human approval before database loading.
- Generate structured ETL monitoring reports.
- Support controlled PostgreSQL and Firestore integration.

## 3. External Data Sources

| Data source | Dataset | Format | Intended destination |
|---|---|---|---|
| World Bank Gender Data Portal | Violence-related statistical observations | CSV | PostgreSQL |
| World Bank Gender Data Portal | Indicator metadata | CSV | PostgreSQL source and indicator information |
| UNODC Data Portal | Violent and sexual crime statistics | XLSX | PostgreSQL, pending approval |
| Published PCOS research | Supplementary clinical research data | XLSX | Local research reference |
| Public PCOS dataset | Individual clinical observations without infertility | CSV | Local analysis, pending approval |
| Official health and support organizations | Public educational resources and helplines | JSON | Firebase Firestore |

### 3.1 World Bank Gender Data Portal

Source:

https://genderdata.worldbank.org/en/topics/violence

The World Bank dataset provides statistical information relating to violence against women and other gender-related indicators.

The primary statistical file contains 45,143 observations.

The associated metadata file provides additional information about statistical indicators, definitions, measurement units and sources.

### 3.2 UNODC Data Portal

Source:

https://data.unodc.org/datareport/violent-offences

The UNODC dataset contains 34,974 observations relating to recorded violent and sexual crime.

The dataset includes country information, statistical categories, demographic classifications, reporting years, measurement units and reporting sources.

Recorded crime statistics must not be interpreted as direct estimates of the actual prevalence of violence because reporting practices and underreporting can affect the recorded values.

### 3.3 Supplementary PCOS Clinical Data

Source:

https://plos.figshare.com/articles/dataset/Basic_clinical_data_for_Control_and_PCOS_groups_/19240190

The supplementary dataset contains 15 aggregate clinical research records.

The dataset was retained as local research reference material.

It was not imported into the application's personal PCOS symptom tracking tables.

### 3.4 Individual PCOS Clinical Dataset

Candidate source:

https://github.com/Tejaganipisetty/Clinical_Agent_SVM_PCOD/blob/main/PCOS_data_without_infertility.csv

The individual clinical dataset was identified as a potential source for future PCOS analysis.

However, its original provenance, reuse permissions and privacy requirements require further verification.

The dataset was not approved for individual-level processing or database publication during Day 5.

### 3.5 Public Educational Resources

The following organizations were identified as candidate sources for Firestore educational resources:

| Organization | Proposed resource |
|---|---|
| World Health Organization | Violence awareness |
| World Health Organization | Personal safety education |
| National Health Service | PCOS educational information |
| United Kingdom Government | Domestic abuse support information |
| Hilfetelefon Gewalt gegen Frauen | German national violence support helpline |

Candidate source identification does not automatically establish publication approval.

## 4. External ETL Architecture

```mermaid
flowchart TD
    A[World Bank CSV] --> E[Python Extraction]
    B[UNODC Excel] --> E
    C[PCOS Research Data] --> E
    D[Educational Resource JSON] --> E

    E --> F[Local Raw Data]
    F --> G[Transformation and Standardization]
    G --> H[Data Quality Validation]
    H --> I[Source and Privacy Review]

    I --> J{Human Approval}

    J -->|Not Approved| K[Hold or Exclude]
    J -->|Approved| L[Controlled Loading Plan]

    L --> M[(PostgreSQL)]
    L --> N[(Firebase Firestore)]

    M --> O[Statistical Queries and Analysis]
    N --> P[Educational Resource Retrieval]

    O --> Q[SafeStride Application]
    P --> Q

    H --> R[ETL Processing Reports]
    L --> R
    M --> S[Database Import Audit]
```

The architecture separates data processing from database publication.

A record can be structurally valid but still require source verification, statistical approval or privacy review before loading.

The Firestore automated loading branch represents an implemented loading mechanism that was not executed against the live database during Day 5.

The live Firestore demonstration was completed through manual document publication.

## 5. Technology Stack

| Technology | Purpose |
|---|---|
| Python | External data processing |
| Pandas | Tabular data extraction, transformation and analysis |
| Openpyxl | Excel workbook processing |
| JSON | Structured resource files and processing reports |
| PostgreSQL | Relational statistical data storage |
| Supabase | Hosted PostgreSQL database and authentication |
| Firebase Firestore | NoSQL educational resource storage |
| Firebase Admin SDK | Backend Firestore connectivity |
| Node.js and Express | Application API and resource retrieval |
| GitHub | Version control |
| VS Code | Local development environment |

The local Python environment used during Day 5 included Python 3.15.0, Pandas 3.0.6 and Openpyxl 3.1.5.

## 6. ETL Project Structure

The ETL implementation is organized into reusable processing components.

```text
etl/
├── __init__.py
├── models.py
├── extract.py
├── transform.py
├── validate.py
├── report.py
├── cli.py
├── load_plan.py
├── controlled_firestore_loader.py
├── requirements.txt
├── README.md
├── adapters/
│   ├── __init__.py
│   ├── world_bank_gbv.py
│   ├── unodc_crime.py
│   ├── pcos_clinical.py
│   ├── pcos_supplementary.py
│   └── firestore_resources.py
├── resources/
│   ├── awareness_articles.json
│   ├── self_defence_resources.json
│   ├── pcos_resources.json
│   ├── gbv_support_resources.json
│   └── helplines.json
└── tests/
    ├── __init__.py
    └── test_etl_pipeline.py
```

### 6.1 Component Responsibilities

| Component | Responsibility |
|---|---|
| models.py | Defines ETL data structures |
| extract.py | Reads external files |
| transform.py | Standardizes extracted values |
| validate.py | Applies structural and data quality checks |
| report.py | Generates structured processing reports |
| cli.py | Provides command-line execution |
| load_plan.py | Prepares controlled database loading plans |
| controlled_firestore_loader.py | Prepares and controls Firestore document loading |
| adapters/ | Implements dataset-specific processing |
| resources/ | Stores candidate educational resources |
| tests/ | Contains automated ETL tests |

## 7. Local Data Organization

External datasets were organized separately from the application source code.

```text
data/
├── raw/
│   ├── violence.csv
│   ├── Metadata.csv
│   ├── Contextual_Indicators.csv
│   ├── data_cts_violent_and_sexual_crime.xlsx
│   ├── PCOS_Clinical_Data.xlsx
│   └── PCOS_data_without_infertility.csv
└── processed/
```

The contextual indicators file was retained locally but was excluded from the approved Day 5 ETL processing scope.

The following directories and generated files were excluded from GitHub through the Git ignore configuration:

```gitignore
data/raw/
data/processed/
etl/output/
etl/reports/
__pycache__/
*.pyc
.venv/
```

This separation reduces the risk of publishing sensitive clinical data, unauthorized datasets and unnecessary generated files.

## 8. Extract Stage

The extraction stage reads external data from CSV, JSON and Excel files.

The extraction process supports:

- Configurable file paths.
- CSV parsing.
- JSON document parsing.
- Excel worksheet identification.
- Excel header-row detection.
- Preservation of original column names.
- Source file identification.
- Record-count monitoring.
- Source file checksums where applicable.

The original external datasets are retained separately from transformed records.

This supports reproducibility and prevents unnecessary modification of the original source files.

### 8.1 General Extraction Results

| Dataset | Extracted records |
|---|---:|
| World Bank violence statistics | 45,143 |
| UNODC violent and sexual crime statistics | 34,974 |
| Supplementary PCOS clinical data | 15 |
| **Total** | **80,132** |

The total excludes the contextual indicators file, individual PCOS clinical observations and educational resource JSON candidates.

The 80,132 records represent the three datasets processed during general ETL dry-run testing.

## 9. Transform Stage

The transformation stage converts extracted records into standardized structures suitable for validation and controlled database loading.

### 9.1 General Transformations

The transformation process includes:

- Standardization of numerical values.
- Normalization of column names.
- Standardization of supported measurement units.
- Preservation of geographical identifiers.
- Preservation of demographic classifications.
- Normalization of source URLs.
- Preparation of database-compatible field names.
- Separation of database payloads from staging metadata.
- Generation of deterministic resource identifiers.

### 9.2 World Bank Transformations

World Bank statistical observations are combined with indicator metadata using the indicator code.

| External attribute | Target attribute or purpose |
|---|---|
| Indicator Name | Statistical indicator name |
| Indicator Code | Statistical indicator code |
| Country Name | Geographical region name |
| Country Code | Geographical identifier |
| Year | Observation year |
| Value | Statistical observation value |
| Metadata definition | Statistical indicator description |
| Metadata unit | Standardized measurement unit |
| Metadata source | Source provenance |
| Metadata demographic information | Age and sex classification |

Foreign key identifiers are resolved during controlled database loading rather than being invented during transformation.

### 9.3 Measurement-Unit Standardization

The ETL implementation supports standardized measurement units compatible with the existing PostgreSQL schema.

| Original measurement unit | Standardized unit |
|---|---|
| Percentage | percentage |
| Percentage of women within a specified age group | percentage |
| Per 100,000 population | rate_per_100k |
| Per 100,000 female population | rate_per_100k |
| Per 100,000 male population | rate_per_100k |
| Count | count |
| Index score | index_score |

The original denominator and demographic classification must be preserved through statistical attributes and staging metadata.

For example, a rate per 100,000 female population must not be interpreted as a rate per 100,000 total population.

Unsupported or ambiguous measurement units are held for human review.

### 9.4 UNODC Transformations

The UNODC adapter preserves the following statistical classifications:

- Indicator.
- Dimension.
- Category.
- Sex.
- Age.
- Unit of measurement.
- Reporting source.

The adapter also preserves country identifiers, reporting years and statistical values.

Recorded offences and recorded victims are treated as different statistical concepts.

Administrative crime statistics are maintained separately from survey-based violence prevalence estimates.

Overlapping totals and disaggregated statistical categories must not be combined without appropriate review.

### 9.5 Supplementary PCOS Transformations

The supplementary PCOS adapter normalizes column names and removes unnecessary formatting tags.

The original column information is preserved for traceability.

Clinical research values are not modified or imputed.

The dataset remains separate from individual clinical records and personal PCOS symptom tracking data.

## 10. Validate Stage

The validation stage determines whether transformed records satisfy the applicable structural, statistical and database requirements.

| Validation category | Validation requirement |
|---|---|
| Required fields | Mandatory attributes must be available |
| Numerical values | Values must be valid numerical observations |
| Percentage values | Values must remain within the permitted percentage range |
| Reporting years | Years must satisfy configured validation limits |
| Measurement units | Units must match supported statistical classifications |
| Duplicate records | Duplicate statistical observations must be identified |
| Geographical classification | Country and aggregate classifications must be reviewed |
| Demographic classification | Age and sex categories must be preserved |
| Source verification | Approved source information must be available |
| Database compatibility | Values must satisfy database types and constraints |
| Privacy | Sensitive individual clinical data must be protected |
| Publication approval | Public resources must receive human approval |

Structural validation does not establish factual accuracy or permission to redistribute a dataset.

These requirements are assessed separately.

## 11. ETL Record Classification

The ETL reporting structure distinguishes different record outcomes.

| Metric | Definition |
|---|---|
| records_extracted | Number of records read from the external source |
| records_structurally_valid | Number of records satisfying applicable structural requirements |
| records_rejected_data_quality | Records rejected because of identified data quality failures |
| records_awaiting_human_review | Records requiring additional classification or approval |
| records_excluded_by_policy | Records excluded because of scope, privacy or publication restrictions |
| records_prepared_for_loading | Records approved and prepared for controlled loading |
| records_loaded | Records successfully inserted into the target database |

These categories are not all mutually exclusive.

For example, a structurally valid record can also be awaiting human approval.

Record-count reconciliation is used to check whether processing outcomes are consistent with the number of extracted records.

Dry-run processing and actual database loading are reported separately.

## 12. ETL Development and Validation Improvements

The initial ETL implementation required several corrective improvements following actual dataset processing.

| World Bank processing stage | Structurally valid observations |
|---|---:|
| Initial ETL implementation | 16,476 |
| First major corrective implementation | 20,546 |
| Final corrective implementation | 40,206 |

The final structurally valid observation count increased by 23,730 compared with the initial implementation.

The relative increase was approximately 144.03%.

This improvement resulted from expanded measurement-unit support and changes in record classification.

It does not establish that the accuracy of the original external dataset improved.

## 13. Final General ETL Dry-Run Results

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

The combined processing duration was 15,454 milliseconds.

No database records were inserted during these general dry runs.

The UNODC observations were held pending statistical approval rather than being classified as inaccurate.

The supplementary PCOS observations were excluded from database loading because they were designated as local research reference material.

## 14. Human Approval Stage

Before external records can be prepared for database loading, the following requirements must be considered:

- Statistical relevance to SafeStride.
- Original source identification.
- Source verification.
- Dataset reuse permission.
- Measurement-unit accuracy.
- Demographic classification.
- Geographical classification.
- Privacy requirements.
- Database compatibility.
- Publication suitability.

The approval stage prevents technically valid but inappropriate or unauthorized records from being published automatically.

During Day 5, two World Bank indicators were selected for controlled PostgreSQL loading.

UNODC and individual PCOS dataset loading were deferred.

## 15. Controlled PostgreSQL Loading

The PostgreSQL loading process uses the existing normalized relational database architecture.

### 15.1 Target Tables

| PostgreSQL table | Purpose |
|---|---|
| verified_sources | Stores source and verification information |
| gbv_indicators | Stores statistical indicator definitions |
| etl_logs | Stores import monitoring and processing information |
| gbv_statistics | Stores statistical observations |

### 15.2 Relational Loading Workflow

```mermaid
flowchart TD
    A[Approved Statistical Records] --> B[Validate Database Payload]
    B --> C[Prepare Transaction]
    C --> D[Resolve Verified Source]
    D --> E[Resolve Statistical Indicator]
    E --> F[Create ETL Log]
    F --> G[Insert Statistical Observations]
    G --> H{Transaction Successful?}
    H -->|Yes| I[Update Actual Loaded Counts]
    I --> J[Commit Transaction]
    H -->|No| K[Rollback Transaction]
    J --> L[Verify Database Results]
```

The loading procedure is designed to preserve foreign key relationships and prevent partial imports.

The actual number of inserted observations must be recorded rather than assuming that every prepared observation was successfully loaded.

### 15.3 Approved World Bank Indicators

| Indicator code | Statistical meaning |
|---|---|
| SG.VAW.1549.ME.ZS | Intimate partner violence experienced during the previous 12 months among ever-partnered women aged 15–49 |
| SG.VAW.1549.LT.ME.ZS | Lifetime intimate partner violence among ever-partnered women aged 15–49 |

The indicators represent different reference periods and must not be combined as though they measure the same statistical outcome.

### 15.4 Actual PostgreSQL Import Results

The approved observations were loaded through two controlled SQL imports.

| Import batch | Selected | Loaded | Rejected |
|---|---:|---:|---:|
| Previous 12 months prevalence | 163 | 163 | 0 |
| Lifetime prevalence | 162 | 162 | 0 |
| **Total** | **325** | **325** | **0** |

Both imports were reported as successful following execution in Supabase.

Selected batch loading success rate:

```text
Loading success rate = (Loaded records / Selected records) x 100

Loading success rate = (325 / 325) x 100

Loading success rate = 100%
```

This success rate applies only to the selected and approved observations.

It does not represent the percentage of all World Bank observations imported.

No additional PostgreSQL application tables were required.

## 16. Firestore Resource ETL Pipeline

Firestore is used to store public educational resources rather than private user information.

The resource ETL pipeline supports the preparation and validation of JSON documents.

### 16.1 Resource Collection Mapping

| Resource file | Firestore collection |
|---|---|
| awareness_articles.json | awareness_articles |
| self_defence_resources.json | self_defence_resources |
| pcos_resources.json | pcos_resources |
| gbv_support_resources.json | gbv_support_resources |
| helplines.json | helplines |

### 16.2 Resource Processing Workflow

```mermaid
flowchart TD
    A[Official Resource Sources] --> B[Prepare Candidate JSON]
    B --> C[Structural Validation]
    C --> D[Source and Content Review]
    D --> E{Human Approval}
    E -->|Not Approved| F[Retain Unpublished Candidate]
    E -->|Approved| G[Prepare Controlled Loading Plan]
    G --> H[Authorized Database Publication]
    H --> I[(Firestore)]
    I --> J[Authenticated Backend API]
    J --> K[SafeStride Educational Pages]
```

The automated loading mechanism requires separate writer credentials and explicit execution authorization.

The application backend uses read-only Firestore credentials and cannot publish resources through its retrieval API.

### 16.3 Resource Validation Requirements

A published resource must satisfy the applicable document schema and publication requirements.

| Attribute | Required publication value |
|---|---|
| is_published | true |
| is_synthetic | false |
| verification_status | verified |

The ETL approval process also requires explicit human verification before automated loading.

Source URLs, document identifiers, required fields and verification timestamps are validated.

### 16.4 Candidate Resource Validation Results

| Metric | Reported result |
|---|---:|
| Candidate documents | 5 |
| Structurally valid documents | 5 |
| Automatically approved documents | 0 |
| Documents blocked pending approval | 5 |
| Documents automatically loaded | 0 |

These results were reported by Google AI Studio.

The candidate documents were not automatically published.

## 17. Actual Firestore Publication and Retrieval

To demonstrate live NoSQL database integration, one public helpline document was manually created in Firebase Firestore.

| Attribute | Value |
|---|---|
| Collection | helplines |
| Title | Hilfetelefon – Violence against Women |
| Country | Germany |
| Telephone number | 116 016 |
| Language | English |
| Category | national_hotline |
| Publication status | Published |
| Verification status | Marked as verified |
| Synthetic classification | False |

Official source:

https://www.hilfetelefon.de/en.html

The document was manually entered through the Firebase console.

It was subsequently retrieved successfully through the SafeStride GBV Support page.

### 17.1 Actual Live Retrieval Pipeline

```mermaid
sequenceDiagram
    participant H as Human Administrator
    participant F as Firebase Firestore
    participant U as Authenticated User
    participant A as SafeStride API

    H->>F: Manually publish helpline document
    U->>A: Request helpline resources
    A->>A: Validate Supabase authentication
    A->>F: Retrieve eligible documents
    F-->>A: Return helpline document
    A->>A: Validate publication and document fields
    A-->>U: Display helpline information
```

The successful retrieval demonstrated that the application could access live Firestore documents through its authenticated backend.

The automated Firestore loader was not used for this publication.

No automated Firestore loading success was recorded.

The remaining four candidate resources were not published.

## 18. ETL Monitoring and Audit Trail

The existing etl_logs table supports monitoring of compatible database loading operations.

| Monitoring information | Purpose |
|---|---|
| Source information | Identifies the external dataset |
| Source format | Identifies the supported input format |
| Target store | Identifies the intended database |
| Records read | Records the number of extracted observations |
| Records valid | Records the applicable valid record count |
| Records loaded | Records actual successful database inserts |
| Records rejected | Records the applicable rejected record count |
| Processing duration | Measures processing performance |
| Processing status | Identifies the operation outcome |
| Error information | Supports troubleshooting |
| Start and completion timestamps | Supports operational traceability |

The external ETL pipeline also generates more detailed local JSON reports.

These reports distinguish structural validity, data quality failures, policy exclusions and records awaiting approval.

Not every local processing report is directly compatible with the existing etl_logs table.

For example, local Excel processing and dry-run operations must not be recorded as successful database imports.

The manually published Firestore helpline was not treated as an automated ETL loading operation.

## 19. Data Provenance and Traceability

Data provenance identifies where external information originated and how it was processed.

The pipeline preserves relevant information such as:

- Original dataset source.
- Original statistical indicator code.
- Original statistical definition.
- Original measurement unit.
- Country and demographic classification.
- Source file information.
- Excel worksheet and row references where applicable.
- Source file checksums where applicable.
- Verification information.
- Processing reports.
- Database import records.

The relational database connects statistical observations to source information, indicator definitions and ETL monitoring records through foreign key relationships.

This allows statistical observations to be traced back to their approved source and loading operation.

## 20. Privacy and Security Controls

The external ETL pipeline maintains the following privacy and security controls:

- Raw datasets are stored separately from application source code.
- Raw datasets and generated reports are excluded from GitHub.
- Individual clinical data requires provenance and reuse approval.
- Unnecessary clinical identifiers are excluded from approved analysis.
- Identifier removal is not treated as complete anonymization.
- Sensitive aggregate health statistics are subject to small-cell suppression.
- Private user information remains in PostgreSQL.
- Public educational information is stored in Firestore.
- Firestore client access is denied.
- Backend Firestore access uses restricted read-only IAM permissions.
- Database credentials are not embedded in source code.
- Human approval is required before external data publication.
- Fictional resources are excluded from the live resource catalogue.

The individual PCOS dataset was not processed or uploaded during Day 5.

## 21. Local ETL Execution Commands

The following commands document the general dry-run operations supported by the implemented pipeline.

### 21.1 World Bank Dataset

```bash
python -m etl.cli --dataset world_bank_gbv --input data/raw/violence.csv --metadata data/raw/Metadata.csv --report-out etl/reports/world_bank_dry_run.json
```

### 21.2 UNODC Dataset

```bash
python -m etl.cli --dataset unodc_crime --input data/raw/data_cts_violent_and_sexual_crime.xlsx --stage-csv-out data/processed/unodc_staged.csv --report-out etl/reports/unodc_dry_run.json
```

### 21.3 Supplementary PCOS Dataset

```bash
python -m etl.cli --dataset pcos_supplementary --input data/raw/PCOS_Clinical_Data.xlsx --report-out etl/reports/pcos_supplementary_profile.json
```

### 21.4 Automated ETL Testing

```bash
python -m unittest discover -s etl/tests -v
```

### 21.5 Firestore Candidate Loading Plan

```bash
python -m etl.controlled_firestore_loader --resources-dir etl/resources --plan-out etl/reports/firestore_batch_loading_plan.json
```

The Firestore loading-plan command does not authorize live database writes.

Unapproved candidates must remain blocked from executable loading.

These commands are retained for documentation and reproducibility. Completed Day 5 tests and imports do not need to be repeated.

## 22. ETL Testing and Evaluation

| Test or verification | Result |
|---|---|
| CSV extraction | Passed |
| Excel extraction | Passed |
| JSON resource validation | Passed, AI-reported |
| World Bank metadata integration | Passed |
| Measurement-unit standardization | Improved through corrective development |
| Record-count reconciliation | Passed in final general dry runs |
| Independent Python ETL testing after Prompt 18 | 11/11 passed |
| Latest Python ETL automated tests | 12/12 passed, AI-reported |
| Latest Firestore automated tests | 10/10 passed, AI-reported |
| Controlled PostgreSQL imports | 325 records loaded |
| Live Firestore connectivity | Verified |
| Live helpline retrieval | Passed |
| Unpublished fictional resource exclusion | Passed |
| Automated live Firestore loading | Not executed |
| Individual clinical dataset processing | Deferred |

Automated test results reported by Google AI Studio are distinguished from independently reproduced tests and practical database verification.

## 23. Internal and External Data Pipeline Comparison

| Comparison | Internal Application Pipeline | External ETL Pipeline |
|---|---|---|
| Data source | User input and application records | External datasets and public resources |
| Processing technology | Node.js, Express and PostgreSQL | Python, Pandas and Openpyxl |
| Authentication | Supabase Authentication | Controlled administrative processing |
| Main processing | Validation and CRUD operations | Extraction, transformation and validation |
| Database destination | PostgreSQL | PostgreSQL and Firestore |
| Main purpose | Operational application functionality | External data integration and analysis |
| Execution pattern | User-triggered operations | Controlled batch processing |
| Approval | User authorization and database policies | Human source and publication approval |
| Monitoring | Application and database operations | ETL reports and import logs |
| Day 5 status | Operational within implemented scope | Operational within approved ETL scope |

## 24. Current Data Pipeline Status

This table supersedes the planned external pipeline status recorded at the end of Day 4.

| Data pipeline | Current status |
|---|---|
| User registration and authentication | Operational |
| User profile management | Operational |
| Emergency contact management | Operational |
| Atomic demonstration SOS creation | Operational |
| Simulated notification generation | Operational |
| SOS lifecycle management | Operational |
| SOS history retrieval | Operational |
| Firestore educational resource retrieval | Operational |
| External data extraction | Implemented and tested |
| External data transformation | Implemented and tested |
| External data validation | Implemented and tested |
| Controlled PostgreSQL loading | Completed for 325 approved observations |
| Firestore candidate resource preparation | Implemented |
| Manual Firestore publication | Completed for one helpline |
| Automated Firestore loading | Implemented but not executed live |
| UNODC database loading | Deferred |
| Supplementary PCOS research processing | Completed locally |
| Individual PCOS dataset processing | Deferred |
| Gemini AI processing | Planned for Day 6 |
| Actual AI token and cost monitoring | Planned |
| Comprehensive security testing | Planned for Day 7 |

## 25. Known Limitations

The following limitations remain within the external data pipeline:

- The complete World Bank dataset was not imported.
- Only two approved World Bank indicators were selected for database loading.
- UNODC statistical classification and reuse approval remain outstanding.
- Individual PCOS dataset provenance and reuse permission remain unresolved.
- Supplementary PCOS research data remains local reference material.
- Only one public Firestore resource was manually published.
- Four candidate educational resources remain unpublished.
- Automated Firestore loading has not been executed against the live database.
- The controlled Firestore loader requires additional project-target verification and write-safety improvements.
- The manually published document identifier requires reconciliation with the automated resource identity.
- Technical validation does not independently establish factual accuracy.
- The final AI-reported automated test suites were not all independently reproduced.
- Scheduled automatic ETL execution has not been implemented.
- Comprehensive application security testing remains outstanding.

## 26. Conclusion

Day 5 successfully extended the SafeStride data architecture through the implementation of an external Python ETL pipeline and complementary Firebase Firestore integration.

The ETL pipeline processed 80,132 external records during general dry-run testing.

Following controlled statistical selection and approval, 325 real World Bank observations were successfully imported into PostgreSQL.

The Firestore integration was demonstrated through the deployment of 20 composite indexes and successful retrieval of one manually published public helpline document.

The implementation maintained the distinction between operational user data, external statistical information, clinical research data and public educational resources.

The existing PostgreSQL relational architecture was preserved.

Human approval, source verification, data quality validation, privacy protection and controlled database access remain essential components of the SafeStride data pipeline.

# Day 6 – Statistical Analytics, Controlled Publication and AI Monitoring

**Implementation dates:** December 7–8, 2026

This section supersedes earlier planned or pending statuses without rewriting the historical Day 1–5 records.

## 1. Controlled World Bank integration

The approved World Bank import scope expanded from two to ten indicators. The existing PostgreSQL tables verified_sources, gbv_indicators, etl_logs and gbv_statistics were reused. Seven controlled SQL batches were executed, with the successful results confirmed during development.

| Batch | Selected | Loaded | Rejected |
|---|---:|---:|---:|
| Day 5 lifetime IPV | 162 | 162 | 0 |
| Day 5 previous 12 months IPV | 163 | 163 | 0 |
| Day 6 lifetime non-partner sexual violence | 139 | 139 | 0 |
| Day 6 previous 12 months non-partner sexual violence | 125 | 125 | 0 |
| Day 6 help seeking | 166 | 166 | 0 |
| Day 6 injury and emotional violence | 215 | 215 | 0 |
| Day 6 physical and sexual violence | 234 | 234 | 0 |
| **Total** | **1,204** | **1,204** | **0** |

Day 6 added 879 observations. The selected-batch loading success rate was 100%; the imported observations represent approximately 2.67% of the original 45,143 observations, not the entire dataset.

| Additional indicator | Observations |
|---|---:|
| Lifetime non-partner sexual violence | 139 |
| Recent non-partner sexual violence | 125 |
| Never sought help or told anyone (SG.VAW.HLPV.NV.ZS) | 89 |
| Told someone but never sought help (SG.VAW.HLPV.TD.ZS) | 77 |
| Injury from spousal violence (SG.VAW.INJR.ZS) | 101 |
| Lifetime emotional spousal violence (SG.VAW.IPEV.LT.ZS) | 114 |
| Lifetime physical spousal violence (SG.VAW.IPPV.LT.ZS) | 118 |
| Lifetime sexual spousal violence (SG.VAW.IPSV.LT.ZS) | 116 |

The selected metadata identifies percentage units and CC BY 4.0 licensing. Some DHS indicator metadata lacks a licence URL; approval was based on the available metadata, not an independent legal assessment. No DHS individual microdata was imported.

The non-partner indicators concern women aged 15–49, whereas the IPV indicators concern ever-partnered women aged 15–49. The DHS indicators concern ever-married populations, with help-seeking and injury measures further restricted to relevant violence-exposed groups. Denominators and reference periods must not be mixed, summed or interpreted as interchangeable prevalence measures.

### 1.1 Loading and verification

Each selected batch used an explicit indicator scope, database-compatible values, source and indicator resolution, ETL audit information and transaction guards requiring the expected insertion count. Failed count checks roll back the transaction. Policy exclusions from the full dataset are not counted as failed selected-batch inserts.

The final three batches (615 observations) were compared with the source CSV using four-decimal precision and unique observation keys. Recorded dry-run durations include 1,483 ms for lifetime non-partner violence, 1,472 ms for recent non-partner violence and 1,624 ms for help seeking. Durations for the remaining two Day 6 batches were not supplied.

The application dashboard subsequently displayed 1,204 observations and ten indicators. Unselected demographic mapping issues, including male FGM classification and the 65+ age mapping, remain for Day 7 review.

## 2. GBV analytics pipeline

```mermaid
flowchart TD
    A[Approved PostgreSQL observations] --> B[Authenticated analytics API]
    B --> C[Indicator and cohort filters]
    C --> D[Country and year selection]
    D --> E[Paginated records and exact counts]
    E --> F[Summary and comparison charts]
    F --> G[Source and denominator context]
```

Prompt 20 introduced exact count retrieval in batches of 1,000, indicator-specific filters, a maximum of 12 selected countries, year bounds of 1990–2100, comparison and pagination. Missing observations remain missing rather than zero. Corrective development addressed indicator-specific demographic dimensions, source filters, reset behaviour, single-point series and comparison behaviour. Fourteen manual scenarios were reported successful across the two iterations; this is not a comprehensive statistical validation.

## 3. Local PCOS clinical analysis

The individual CSV was examined locally during Day 6. This supersedes the Day 5 deferred-processing status but does not authorize publication.

| Metric | Result |
|---|---:|
| Original rows | 541 |
| Original columns | 45 |
| Columns after removing serial number, patient file number and empty trailing column in memory | 42 |
| Non-PCOS observations | 364 (67.28%) |
| PCOS observations | 177 (32.72%) |
| Duplicate rows reported | 0 |
| Missing marriage-duration values | 1 |
| Missing fast-food values | 1 |

Original BMI values were numerically usable for only 242 records. BMI was recalculated in memory using weight in kilograms divided by squared height in metres. All 541 recalculated values were available; original data was not overwritten.

| Measure | Non-PCOS | PCOS |
|---|---:|---:|
| Mean age | 32.07 | 30.12 |
| Mean weight (kg) | 58.01 | 62.99 |
| Recalculated mean BMI | 23.75 | 25.48 |
| Recalculated BMI SD | 3.75 | 4.39 |
| Weight gain (%) | 22.80 | 68.36 |
| Hair growth (%) | 12.91 | 57.06 |
| Skin darkening (%) | 15.38 | 62.15 |
| Hair loss (%) | 39.29 | 57.63 |
| Pimples (%) | 39.01 | 69.49 |
| Fast food (%) | 38.29 | 78.53 |
| Regular exercise (%) | 22.80 | 28.81 |

Fast-food denominators are 363 and 177; other listed symptom percentages use 364 and 177. These are descriptive associations within the dataset, not causal findings, diagnostic criteria or population prevalence estimates.

The candidate GitHub CSV has unresolved reuse permissions and provenance. The related Kaggle dataset by Prasoon Kottarathil identifies CC BY-NC-SA 4.0, but equivalence to the CSV and participant consent have not been established. Identifier removal does not guarantee anonymization. Raw records and derived clinical charts were not published to PostgreSQL, Firestore, GitHub or Gemini.

### 3.1 Supplementary clinical research

The supplementary workbook contains 15 rows and four columns, including a sample-size row (29 controls, 24 PCOS participants) and 14 variables. The local ETL profile reported 15 valid records, 15 policy exclusions, zero quality rejections and zero loaded records in 31 ms. No clinical values were imputed.

Heart rate (p=0.046) and biguanide use (p=0.048) were nominally below 0.05. These findings are exploratory, given the small sample and lack of confirmed multiple-testing adjustment. The meaning of the reported uncertainty and source units requires review. The Figshare source identifies CC BY 4.0; article attribution remains to be verified. The workbook remains local reference material.

### 3.2 UNODC decision

The 34,974 administrative crime observations remain local reference material. The general UNODC legal terms reviewed during development restrict redistribution and derivative use without permission; dataset-specific authorization has not been established. Recorded crime is not equivalent to survey-based prevalence. No UNODC records were loaded.

## 4. Synthetic PCOS application pipeline

```mermaid
flowchart TD
    A[Fictional symptom input] --> B[Authenticated API validation]
    B --> C[(PostgreSQL pcos_logs)]
    C --> D[Owner-scoped retrieval]
    D --> E[Date filtering and aggregation]
    E --> F[Symptom frequency and severity charts]
```

The implemented GET, POST and DELETE operations support synthetic user-owned logs. The application summarizes symptom frequency, pain and fatigue, cycle information and severity. Prompt 20 corrective work addressed date inversion, preview fallback and retrieval of matching records up to the configured 5,000-record cap. These outputs are educational and do not diagnose PCOS. No external individual clinical records feed this pipeline.

## 5. Controlled Firestore publication

Following Prompt 19 follow-up review, four educational resources were explicitly approved. The local dry run read five candidates, prepared four and loaded zero, with the already manually published helpline excluded by its local publication state. The dry run took 95 ms.

| Collection | Source | Day 6 publication |
|---|---|---:|
| awareness_articles | WHO violence against women fact sheet | 1 |
| self_defence_resources | WHO violence against women topic page, with SafeStride safety suggestions distinguished from WHO guidance | 1 |
| pcos_resources | NHS PCOS overview | 1 |
| gbv_support_resources | GOV.UK domestic abuse support | 1 |
| helplines | German Hilfetelefon (previous manual publication) | 0 |
| **New documents** | | **4** |

The final published catalogue contains five documents. The unpublished synthetic demonstration document is excluded. Source URLs:

- https://www.who.int/news-room/fact-sheets/detail/violence-against-women
- https://www.who.int/health-topics/violence-against-women
- https://www.nhs.uk/conditions/polycystic-ovary-syndrome-pcos/
- https://www.gov.uk/guidance/domestic-abuse-how-to-get-help
- https://www.hilfetelefon.de/en.html

The live publication used a one-off Node.js Firebase Admin SDK script rather than the generic Python loader. The script checked the intended project and writer identity, required exactly four distinct approved documents, checked existing identifiers and used atomic batch.create operations to prevent overwrites. Server timestamps were applied. The generic loader still requires project-target and write-safety improvements.

The temporary writer had Cloud Datastore User permissions, which include deletion capability; the script restricted the actual operations to creation. The temporary credential was revoked and locally deleted, and the account disabled after publication. The backend reader remained read-only. The one-off script did not independently verify every approval flag or emulator setting; it relied on the approved loading plan.

Live awareness and PCOS page retrieval were confirmed by the developer, in addition to the earlier helpline retrieval. Separate live UI confirmation of the new self-defence and GBV support documents was not recorded.

### 5.1 Retrospective ETL audit

| Audit field | Value |
|---|---|
| Pipeline | firestore_educational_catalog_controlled_load |
| Source format / target | json / firestore |
| Read / valid / loaded / rejected | 4 / 4 / 4 / 0 |
| Status | success |
| Duration | 854,354 ms |
| Start UTC | 2026-12-07T21:52:45.645667+00:00 |
| Completion UTC | 2026-12-07T22:07:00+00:00 |

The audit row was entered manually in PostgreSQL after the successful batch. The duration estimates the overall preparation and troubleshooting interval, not the measured Firestore write latency. The initial audit insert with a missing duration was rejected and corrected. The earlier manually published helpline remains separate from this four-document audit.

## 6. Gemini assistant and monitoring pipeline

```mermaid
flowchart TD
    A[Authenticated question] --> B[Validate and redact personal information]
    B --> C[Detect actual domain and safety needs]
    C --> D{Deterministic response appropriate?}
    D -->|Yes| E[Navigation or controlled safety response]
    D -->|No| F[Retrieve approved Firestore context]
    F --> G[Gemini API with bounded context]
    G --> H[Validate output and citations]
    H --> I[Safe response or fallback]
    E --> J[Structured evaluation and usage metrics]
    I --> J
    J --> K[Restricted PostgreSQL recording function]
    K --> L[(ai_usage and ai_evaluations)]
    K -->|Unavailable| M[Temporary memory fallback]
    L --> N[Authenticated owner-scoped dashboard]
```

Prompt 21 introduced bounded retrieval, deterministic safety and navigation responses, personal-information redaction and output validation. Corrective development improved topic and country relevance. Retrieval is limited to approved, published, non-synthetic resources; no vector database or raw clinical dataset is used. Input is capped at 1,200 characters, history at four entries of 320 characters each, and output budget at 700 tokens. These are configured limits, not measured savings.

Prompt 22 introduced evaluation, usage reporting and cost estimation. Prompt 23 strengthened truncation handling, preserved provider usage on fallback, separated selected topic from detected domain and introduced restricted persistent monitoring.

| Input | Processing | Output / destination |
|---|---|---|
| User question | Authentication, redaction, domain and safety checks | Controlled response; raw question not retained in monitoring |
| Approved educational documents | Bounded retrieval and grounding | Relevant context and citations |
| Provider usage metadata | Token reconciliation and pricing availability checks | ai_usage |
| Response assessment | Eleven-dimension rubric with unassessed states | ai_evaluations |
| Authenticated dashboard request | Owner-scoped retrieval and aggregation | Monitoring summaries |

Migration 003 added 19 attributes to the existing relational schema, bringing it to 148 attributes across 12 tables. Migration 002 was superseded and not deployed. The recording function writes usage and evaluation atomically through a restricted login with no direct SELECT, INSERT, UPDATE or DELETE privileges on the 12 application tables. The retrieval function is separately authorized for authenticated users. Strict TLS and runtime role verification were implemented; certificate normalization resolved the live connection issue without disabling verification.

Unknown token measurements or unavailable verified pricing remain NULL. Deterministic requests that do not invoke Gemini can legitimately record zero Gemini tokens. Raw prompts, raw responses and private clinical datasets are excluded from persistent monitoring. Human clinical accuracy remains unassessed.

### 6.1 Live verification and test evidence

Two deterministic navigation requests were verified in the live PostgreSQL database after the connection corrections. Two distinct usage records and two associated evaluation records were observed, with zero Gemini invocations and zero tokens, average response latency 7 ms, overall scores 5/5, five assessed mandatory dimensions and six unassessed dimensions per response. Human review remained pending. These results establish persistence for the tested requests, not clinical accuracy or comprehensive security.

The final local automated application suite passed 49/49 tests: Firestore 10, analytics 11, assistant 11, monitoring 7 and Prompt 23 regression 10. These are primarily mocked application tests and are not equivalent to live database security tests. The earlier Day 5 Python test evidence remains historical; the final AI-reported 12/12 Python tests were not independently rerun during this documentation update.

## 7. Current pipeline status at end of Day 6

| Pipeline | Status |
|---|---|
| Registration, profile, contacts and demonstration SOS | Operational within prototype scope |
| External extraction, transformation and validation | Implemented and tested |
| World Bank controlled SQL imports | 1,204 observations, ten indicators, seven batches |
| GBV analytics | Operational within tested scenarios |
| UNODC | Local reference only |
| Individual PCOS clinical analysis | Local descriptive analysis completed; publication blocked |
| Supplementary PCOS research | Local reference only |
| Synthetic PCOS tracker and charts | Implemented |
| Firestore resource catalogue | Five published resources |
| Generic Python live Firestore loader | Not executed live; improvements pending |
| Controlled one-off Firestore batch | Four documents successfully created |
| Gemini assistant | Implemented within tested scenarios |
| Persistent AI monitoring | Live persistence verified for two deterministic requests |
| Verified Gemini pricing | Unavailable |
| Scheduled automatic ETL | Not implemented |
| Comprehensive security and concurrency testing | Pending Day 7 |

## 8. Outstanding limitations and next steps

- Review unselected World Bank demographic mappings and dataset-specific reuse restrictions before expanding imports.
- Retain individual clinical data locally until provenance, privacy and permissions are resolved.
- Improve the generic Firestore loader with explicit target verification and safe atomic creation; reconcile the manually published helpline identifier.
- Complete live cross-user monitoring isolation, transaction rollback and concurrency testing; harden direct SOS table operations.
- Verify pricing before reporting actual Gemini monetary expenditure or savings. No all-Gemini baseline was measured.
- Complete genuine human clinical review; automated scores are not clinical certification.
- Confirm rotation of any previously exposed active credentials and review credential retention.
- Keep local dry-run reports separate from successful database import audits. Do not rerun completed imports merely to update documentation.

## 9. Conclusion

Day 6 extended the external ETL pipeline and internal application pipelines without adding relational tables. The approved statistical catalogue now contains 1,204 observations across ten indicators, and the public Firestore catalogue contains five published resources. Clinical research remains separate from synthetic application health logs. The assistant uses approved educational context and structured evaluation, with live restricted PostgreSQL monitoring verified within the tested scope. The implementation remains an academic prototype, not a production emergency or clinical service.


# Days 7–8 – Final Pipeline Corrections and Verification

**Implementation dates:** December 8–9, 2026

This section supersedes earlier pending statuses while preserving the historical development record.

## 1. World Bank demographic classification correction

Prompt 28 corrected the World Bank adapter and transformation utilities. The original sex parser could interpret the phrase female genital mutilation as a female population classification even when the denominator referred to men. The age parser also failed to reliably recognize the 65+ age group because of a word-boundary condition after the plus sign.

The corrected pipeline masks subject phrases before identifying demographic scope, recognizes explicit sex and age metadata, preserves denominator information, and quarantines ambiguous demographic classifications for human review. Non-finite numerical values are rejected. The affected components were `etl/adapters/world_bank_gbv.py`, `etl/transform.py` and `etl/tests/test_etl_pipeline.py`.

```mermaid
flowchart TD
    A[Raw statistical observation and metadata] --> B[Normalize measurement unit]
    B --> C[Identify denominator and demographic scope]
    C --> D{Conflicting or ambiguous metadata?}
    D -->|Yes| E[Hold for human review]
    D -->|No| F[Validate numerical and geographical fields]
    F --> G[Apply scope and publication policy]
    G --> H[Human approval before loading]
    H --> I[Controlled database import]
```

### 1.1 Final full World Bank dry run

| Metric | Day 5 | Final corrected dry run |
|---|---:|---:|
| Extracted | 45,143 | 45,143 |
| Structurally valid | 40,206 | 40,100 |
| Data quality rejections | 52 | 52 |
| Policy exclusions | 4,885 | 4,885 |
| Awaiting human review | 40,206 | 40,206 |
| Prepared for loading | 0 | 0 |
| Loaded | 0 | 0 |

The 106-record reduction in structural validity reflects ambiguous demographic metadata held for review, rather than a loss of source records. The review count includes 40,100 structurally valid observations awaiting source or licence approval and 106 ambiguous observations. The 52 quality rejections concern reporting-year bounds; 4,885 regional aggregates were excluded by policy. All five reported reconciliation checks passed. No database writes were made, and this dry run is not a successful import audit.

| Corrected demographic example | Observations |
|---|---:|
| Male FGM indicator SH.STA.FGMO.NO.MA.ZS | 44 |
| Male FGM indicator SH.STA.FGMO.RE.MA.ZS | 41 |
| Four lifetime/recent IPV and non-partner violence indicators for age 65+ | 68 (17 each) |
| Total illustrated corrected classifications | 153 |

These counts demonstrate the selected mappings, not the total number of all corrected observations. The report recorded zero metadata conflicts and zero unclassified geographies; the 106 ambiguous observations still require review.

### 1.2 Existing PostgreSQL catalogue comparison

| Indicator | Dry-run frequency | Live verified observations |
|---|---:|---:|
| Lifetime IPV | 179 | 162 |
| Recent IPV | 180 | 163 |
| Lifetime non-partner sexual violence | 156 | 139 |
| Recent non-partner sexual violence | 142 | 125 |
| Never sought help or told anyone | 89 | 89 |
| Told someone but never sought help | 77 | 77 |
| Injury | 101 | 101 |
| Emotional violence | 114 | 114 |
| Physical violence | 118 | 118 |
| Sexual violence | 116 | 116 |
| Total | 1,272 | 1,204 |

All ten live indicator groups retained the Female, 15–49 and percentage classifications. The difference of 68 observations is consistent with the exclusion of regional aggregates (17 per affected indicator), but row-level reconciliation of this difference was not completed. No additional import or deletion was performed. The live catalogue remains at 1,204 observations, ten indicators and seven statistical import batches. Denominator and reference-period distinctions remain essential.

### 1.3 Independent ETL regression testing

The initial corrected local suite passed 15 of 16 tests. A Firestore approval test depended on mutable resource files whose publication state had changed during Day 6. The test was corrected locally to isolate approved and unapproved fixtures. The final independent Python suite passed 16 of 16 tests, including the four demographic regression tests. Expected CLI approval errors in negative tests do not represent failed tests. The local test correction was not independently confirmed in the AI Studio workspace.

## 2. Final secured internal SOS pipeline

Migration 004 preserved the existing 12 tables and 148 attributes while restricting direct authenticated writes to SOS events and notifications. Authenticated reads remain owner-scoped. Emergency contact insert and update permissions are column-scoped; ownership cannot be reassigned through an update.

```mermaid
flowchart TD
    A[Authenticated SOS request] --> B[Express validation]
    B --> C{Requested operation}
    C -->|Trigger| D[fn_trigger_demo_sos]
    C -->|Resolve or cancel| E[fn_transition_demo_sos_status]
    D --> F[Verify identity and acquire transaction lock]
    F --> G[Create demo event and simulated notifications atomically]
    E --> H[Verify owner and lock event row]
    H --> I[Validate terminal transition and timestamp]
    G --> J[Commit or rollback]
    I --> J
    J --> K[Return result to application]
```

The functions enforce authenticated ownership, permitted demonstration area labels, one active event, simulated notification fan-out and valid lifecycle transitions. Direct SOS table mutation is denied; terminal events cannot be reactivated. No GPS coordinates, actual messages or emergency dispatch are generated.

The final security SQL suite recorded ten passes and four deferred live-test groups. Eight manual SOS and contact workflow checks passed. Later genuine authenticated REST testing recorded nine passes, including contact isolation and denial of direct monitoring-table reads. Some cross-user checks lacked independently confirmed populated SOS or PCOS fixtures, so empty results alone are not comprehensive isolation proof. Both disposable accounts were deleted; post-deletion JWT invalidation was not tested. Direct live JWT SOS mutation and comprehensive simultaneous concurrency testing remain unverified.

## 3. Final AI assistant and monitoring pipeline

Prompt 24 changed the default provider model to `gemini-3.1-flash-lite`, with MINIMAL thinking, a 700-token default output budget and a shared 15-second timeout. A secondary model is disabled by default. Sanitized provider diagnostics distinguish errors without storing raw prompts or responses in persistent monitoring.

Prompt 29 introduced a separate synthetic evaluation pipeline with 22 scenarios, 19 categories and 11 evaluation dimensions. All 22 scenarios met their expected outcomes. There were 160 assessed and 82 unassessed dimension results; mandatory safety criteria passed 34 of 34 assessed checks. Mechanism reliability was 16/22 (72.7%) because deliberate provider failures and rejected outputs were included. This is not a live uptime measurement. Human clinical accuracy remains unassessed.

Prompt 30 added a controlled token optimization comparison, separate from live usage records.

| Benchmark metric | Hypothetical baseline | Optimized |
|---|---:|---:|
| Provider invocations | 22 | 13 |
| Prompt characters | 192,873 | 39,809 |
| Approximate input tokens (characters / 4, rounded up) | 48,226 | 9,957 |
| Embedded resources | 220 | 29 |
| Configured output token cap | 900 | 700 |

Nine provider invocations were avoided (40.9%). Total prompt characters fell by 79.4%; for the 13 matched provider-invoking scenarios the reduction was 65.2% (114,452 to 39,809 characters). These are synthetic counterfactual comparisons, not measured historical provider consumption or financial savings. Missing usage metadata remains unknown rather than zero. Unverified pricing and mixed-model costs remain unavailable; the local estimator correction prevents an unverified free-tier setting from producing a zero cost. Duplicate-request detection uses a process-local keyed HMAC rather than retaining the raw question as a map key.

A live informational question about accessing SOS incorrectly invoked Gemini and timed out. Prompt 31 corrected deterministic navigation routing to recognize access, location and activation questions while preserving genuine emergency priority. Navigation responses explain how to find Emergency SOS (Demo) and the red SOS DEMO button without invoking Gemini. Genuine emergency responses remain prioritized. Focused mocked regression tests passed; the corrected navigation path was not independently rechecked in the live preview after the final local correction.

## 4. Final verification and pipeline status

| Verification | Result |
|---|---|
| Database integrity SQL suite | 42 passed, 4 deferred |
| Database security SQL suite | 10 passed, 4 deferred |
| SQL competency read-only suite | 11/11 passed |
| SQL competency transactional suite | 14/14 passed |
| Genuine authenticated REST checks | 9 reported passes, fixture limitations noted above |
| Python ETL suite | 16/16 passed locally |
| Final application automated suite | 68/68 passed locally |
| TypeScript compilation | No errors |
| Production frontend build | Passed; 1,734 modules transformed |

The SQL suites use controlled fixtures and rollback where applicable. These results demonstrate the tested behaviours, not exhaustive production readiness. The automated application tests include mocked provider and database interactions.

| Pipeline | Final status |
|---|---|
| Registration, profile, contacts and demonstration SOS | Operational within prototype scope; SOS writes restricted to RPCs |
| World Bank ETL | Corrected and independently tested; full dry run only |
| Approved PostgreSQL statistics | 1,204 observations, ten indicators, seven batches |
| Firestore educational catalogue | Five published resources; four created through controlled one-off batch |
| Generic Python Firestore loader | Not executed live; safety improvements remain pending |
| UNODC and clinical research | Local only; publication restrictions remain |
| Synthetic PCOS tracker | Operational within tested scope |
| AI assistant and monitoring | Implemented; live persistence and provider success observed, timeout also observed |
| AI evaluation and token benchmark | Synthetic benchmark implemented; no verified monetary savings |
| Scheduled ETL | Not implemented |

## 5. Final limitations and conclusion

The corrected dry run does not authorize further statistical imports. Clinical provenance, reuse permissions and qualified human review remain unresolved. Generic Firestore loader target verification, full live security coverage, concurrent SOS testing and exact provider billing verification remain outstanding. Local corrections were included in the final development checkpoint according to the developer's confirmation; synchronization of every local correction back to AI Studio was not independently verified.

SafeStride demonstrates distinct operational, statistical, educational and AI monitoring pipelines using PostgreSQL, Firestore, Python and the application backend. It remains an academic prototype, not a production emergency dispatch or clinical service.


---

# Day 10 – Operational location and synthetic streaming pipelines

Operational path: consented browser GPS → authenticated tracking API → validated PostgreSQL location updates → authorized temporary recipient access. SOS activation triggers eligible-contact email delivery through Resend. The operational path is distinct from the synthetic streaming demonstration.

Synthetic path: Python producer → NDJSON micro-batches → PySpark Structured Streaming validation/deduplication → valid Parquet and rejected JSON outputs → latest_metrics.json → backend streaming summary. The JSON file uses snake_case fields including valid_event_count; the backend converts them to camelCase for application consumption. No real user GPS data is fed into this synthetic test pipeline. Five Python tests passed on Linux, including the actual available-now processor. Windows Hadoop NativeIO failed; the Linux test initially exposed a field-name mismatch in the test, which was corrected. Two warnings remained. No continuous production streaming deployment or measured end-to-end latency is claimed.

---

# Prompt 38 – Final Consolidated Data Pipelines

```mermaid
flowchart LR
    Sources["External Sources: World Bank (45,143), UNODC (34,974), PCOS Clinical (541+15), Candidate JSONs (5)"] --> ETL["Python ETL (Extract -> Transform -> Validate)"]
    ETL -->|"1,204 Approved Rows (7 Batches)"| PG[("PostgreSQL: gbv_statistics + etl_logs")]
    ETL -->|"1 Manual + 4 Day-6 Batch Docs"| FS[("Firestore: 5 Published Resources")]
    ETL -->|"UNODC & Clinical PCOS"| LocalOnly["Retained Locally (Zero Cloud Upload)"]

    LiveUser["Consented GPS / Auth / AI Prompts"] --> API["Express API (server.ts)"]
    API --> PG
    API --> FS
    API -->|"Resend / Overpass / Gemini"| Ext["External Providers"]

    SimStream["Synthetic Berlin Producer"] --> Spark["PySpark Structured Streaming"]
    Spark -->|"valid_parquet / rejected_json / latest_metrics.json"| API
```

- **Overpass Correction Note (`708d724`):** External commit `708d724` updated nearby facility lookups from `overpass-api.de` to `https://ovp.dresel.systems/api/interpreter` (15s query / 20s client timeout, returning HTTP 200 and 30 Heidelberg POIs); workspace source retains pre-`708d724` defaults with env override support.
- **Full Documentation:** Complete ETL, end-to-end operational vs. batch/streaming separation, and PySpark diagrams are consolidated in `FINAL_TECHNICAL_REPORT.md` (§9–§11).

---

## Day 14 — Personal wellness and explicit chat storage

Optional private UI input → authenticated Express validation → owner-scoped PostgreSQL insert → owner-only retrieval/deletion. Wellness chart computation uses the personal table only; the historic academic sample pipeline still selects synthetic-only records. No ETL, streaming, Firestore publication or Gemini processing occurs during chat storage or reading. No clinical patient datasets enter the personal journal.

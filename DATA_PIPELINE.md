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

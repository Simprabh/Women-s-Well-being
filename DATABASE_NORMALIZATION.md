# SafeStride – Database Normalization
**Development Stage:** Day 2 – Relational Database Design  
**Database:** PostgreSQL through Supabase  
**Status:** Normalization design completed; practical testing pending.
## 1. Introduction
Database normalization is the process of organizing information into related tables to reduce unnecessary data repetition and improve data consistency.
During the development of SafeStride, normalization principles were applied to organize user information, emergency contacts, SOS events, health records, GBV statistics and AI monitoring information.
The database design considers First Normal Form (1NF), Second Normal Form (2NF) and Third Normal Form (3NF).
All examples used in this document are fictional.
## 2. Objectives of Normalization
The main objectives of normalization in SafeStride are to:
- Reduce unnecessary data duplication.
- Improve data accuracy and consistency.
- Prevent insertion, update and deletion anomalies.
- Establish clear relationships between database entities.
- Improve database maintenance.
- Support reliable SQL queries and data analysis.
## 3. Unnormalized Form (UNF)
Before normalization, information may be stored in a single table containing repeated values and multiple pieces of information within individual fields.
For example, a SafeStride user may have multiple emergency contacts associated with one SOS event.
| User ID | User Name | SOS Event | Emergency Contacts | Notification Status |
|---|---|---|---|---|
| U001 | Nadia Mensah | SOS001 | Amara Okafor, Priya Nair | Simulated, Simulated |
| U002 | Claire Moreau | SOS002 | Lucie Bernard | Simulated |
This structure contains multiple emergency contacts and notification statuses within individual fields.
The structure makes it difficult to search for individual contacts, update notification information and establish reliable relationships between records.
## 4. First Normal Form (1NF)
A table satisfies First Normal Form when each field contains a single value and repeating groups are removed.
To achieve 1NF, each emergency contact is represented in a separate row.
| User ID | User Name | SOS Event ID | Contact ID | Contact Name | Notification Status |
|---|---|---|---|---|---|
| U001 | Nadia Mensah | SOS001 | C001 | Amara Okafor | Simulated |
| U001 | Nadia Mensah | SOS001 | C002 | Priya Nair | Simulated |
| U002 | Claire Moreau | SOS002 | C003 | Lucie Bernard | Simulated |
Each field now contains a single value.
However, the user's name and SOS event identifier are repeated when an event involves multiple emergency contacts.
For this illustrative table, the combination of SOS Event ID and Contact ID can uniquely identify each notification.
Although the table satisfies 1NF, unnecessary repetition remains.
## 5. Second Normal Form (2NF)
A table satisfies Second Normal Form when it satisfies 1NF and every non-key attribute depends on the entire candidate key rather than only part of it.
In the previous example, the contact name depends only on Contact ID. Information about the SOS event depends only on SOS Event ID.
These are partial dependencies.
To reduce these dependencies, the information is separated into related tables.
### 5.1 User Profiles
| User ID (PK) | Full Name |
|---|---|
| U001 | Nadia Mensah |
| U002 | Claire Moreau |
### 5.2 Emergency Contacts
| Contact ID (PK) | User ID (FK) | Contact Name |
|---|---|---|
| C001 | U001 | Amara Okafor |
| C002 | U001 | Priya Nair |
| C003 | U002 | Lucie Bernard |
### 5.3 SOS Events
| SOS Event ID (PK) | User ID (FK) | Status |
|---|---|---|
| SOS001 | U001 | Resolved |
| SOS002 | U002 | Active |
### 5.4 SOS Notifications
| Notification ID (PK) | SOS Event ID (FK) | Contact ID (FK) | Delivery Status |
|---|---|---|---|
| N001 | SOS001 | C001 | Simulated |
| N002 | SOS001 | C002 | Simulated |
| N003 | SOS002 | C003 | Simulated |
The user's name is stored in user_profiles, contact information is stored in emergency_contacts and event information is stored in sos_events.
The simplified notification table connects SOS events with emergency contacts.
This separation removes the partial dependencies present in the original example.
The actual SafeStride notification table retains additional ownership and demonstration-mode attributes for security purposes, as explained later in this document.
## 6. Third Normal Form (3NF)
A table satisfies Third Normal Form when it satisfies 2NF and removes inappropriate transitive dependencies between non-key attributes.
A transitive dependency occurs when a non-key attribute depends on another non-key attribute rather than directly on the key.
### 6.1 Example: GBV Statistics
Before applying 3NF, statistical information could be stored together with indicator definitions and measurement units.
| Statistic ID | Indicator Code | Indicator Name | Measurement Unit | Region | Value |
|---|---|---|---|---|---|
| S001 | GBV001 | Fictional awareness indicator | Percentage | North | 64.5 |
| S002 | GBV001 | Fictional awareness indicator | Percentage | South | 58.2 |
| S003 | GBV002 | Fictional incident rate | Rate per 100,000 | North | 12.4 |
The indicator name and measurement unit depend on the indicator code rather than directly on the statistical observation identifier.
The functional dependency can be represented as:
Statistic ID → Indicator Code → Indicator Name and Measurement Unit
This creates unnecessary repetition.
To address this problem, SafeStride separates indicator definitions from statistical observations.
### 6.2 GBV Indicators
| Indicator ID (PK) | Indicator Code | Indicator Name | Measurement Unit |
|---|---|---|---|
| I001 | GBV001 | Fictional awareness indicator | Percentage |
| I002 | GBV002 | Fictional incident rate | Rate per 100,000 |
### 6.3 GBV Statistics
| Statistic ID (PK) | Indicator ID (FK) | Region | Value |
|---|---|---|---|
| S001 | I001 | North | 64.5 |
| S002 | I001 | South | 58.2 |
| S003 | I002 | North | 12.4 |
Indicator definitions and measurement units are now stored separately from statistical observations.
SafeStride also separates source information into verified_sources and processing information into etl_logs.
This allows multiple statistical observations to reference the same indicator, source or ETL operation without repeatedly storing their descriptive information.
## 7. Normalization of AI Pricing Information
AI model prices may change over time. Storing all pricing information directly within every AI usage record would create unnecessary repetition and make historical cost calculations difficult to maintain.
SafeStride separates pricing information into ai_model_pricing and request information into ai_usage.
### 7.1 AI Model Pricing
| Pricing ID | Model ID | Input Cost per Million Tokens | Output Cost per Million Tokens |
|---|---|---|---|
| P001 | fictional-demo-model | 0.12 | 0.45 |
| P002 | fictional-demo-model | 0.10 | 0.40 |
### 7.2 AI Usage
| Usage ID | Pricing ID (FK) | Prompt Tokens | Completion Tokens |
|---|---|---|---|
| A001 | P001 | 500 | 200 |
| A002 | P002 | 300 | 150 |
The pricing table maintains separate historical pricing records, while AI usage records reference the appropriate pricing period.
This reduces repeated pricing information and supports historical cost analysis.
The actual ai_usage table also retains the model identifier and calculated monitoring values as controlled denormalization.
All pricing values in this example are fictional and do not represent actual AI provider prices.
## 8. Functional Dependencies
Functional dependencies describe how one attribute or group of attributes determines another attribute.
| Table | Functional Dependency |
|---|---|
| user_profiles | id determines profile attributes. |
| emergency_contacts | id determines contact attributes. |
| sos_events | id determines event attributes. |
| sos_notifications | id determines notification attributes. |
| pcos_logs | id determines symptom measurements. |
| verified_sources | id determines source attributes. |
| gbv_indicators | id determines indicator attributes. |
| etl_logs | id determines processing attributes. |
| gbv_statistics | id determines statistical observation attributes. |
| ai_model_pricing | id determines historical pricing attributes. |
| ai_usage | id determines AI request attributes. |
| ai_evaluations | id determines evaluation attributes. |
Additional functional dependencies exist through unique business keys, composite relationships and calculated attributes.
These dependencies must also be considered when evaluating normalization.
## 9. Final Normalization Assessment
| Table | Normalization Assessment |
|---|---|
| user_profiles | 3NF |
| emergency_contacts | 3NF |
| sos_events | 3NF |
| sos_notifications | 1NF with controlled denormalization |
| pcos_logs | 3NF |
| verified_sources | 3NF |
| gbv_indicators | 3NF |
| etl_logs | 3NF |
| gbv_statistics | 3NF |
| ai_model_pricing | 3NF |
| ai_usage | 2NF with controlled denormalization |
| ai_evaluations | 3NF |
Under the functional dependencies identified during the design review, ten application tables are assessed as satisfying 3NF.
Two tables retain intentional departures from higher normal forms to support security and monitoring requirements.
## 10. Controlled Denormalization
Denormalization involves intentionally retaining repeated or derived information to support specific application requirements.
### 10.1 SOS Notifications
The sos_notifications table retains user_id and is_demo_mode even though related information exists in its parent tables.
The combination of sos_event_id and contact_id is a candidate key because each event-contact combination must be unique.
However, user ownership can be determined from the associated event or contact, while demonstration mode can be determined from the associated event.
These dependencies introduce redundancy and prevent the table from fully satisfying 2NF.
The attributes are retained to support composite foreign keys, ownership enforcement and demonstration-mode restrictions.
Database constraints and triggers are designed to prevent inconsistent ownership and demonstration-mode values.
### 10.2 AI Usage
The ai_usage table retains several attributes that can be determined or calculated using other information.
| Attribute | Reason for Retention |
|---|---|
| model_id | Identifies the model even when pricing information is unavailable. |
| reconciled_total_tokens | Supports consistent token consumption reporting. |
| estimated_cost_usd | Maintains an estimated historical request cost. |
| token_reconciliation_status | Supports monitoring of differences between calculated and provider-reported token totals. |
When pricing_id is available, the model identifier can also be determined from the referenced pricing record.
The reconciled token total is derived from individual token measurements, while estimated costs depend on token measurements and applicable pricing.
These dependencies prevent the table from fully satisfying 3NF.
Composite foreign keys, generated columns and database triggers are designed to maintain consistency between these attributes.
## 11. Prevention of Database Anomalies
### 11.1 Insertion Anomaly
An insertion anomaly occurs when new information cannot be added without including unrelated information.
In SafeStride, a GBV indicator can be created before statistical observations are available because indicator definitions are stored separately.
### 11.2 Update Anomaly
An update anomaly occurs when repeated information must be changed in multiple locations.
In SafeStride, contact names are stored in emergency_contacts rather than repeated in every SOS notification.
This reduces the risk of inconsistent contact information.
### 11.3 Deletion Anomaly
A deletion anomaly occurs when deleting one record unintentionally removes unrelated information.
In SafeStride, deleting an SOS notification does not require deleting the associated emergency contact.
Separate tables and foreign key relationships help preserve information that remains relevant.
## 12. Benefits of Normalization for SafeStride
The normalization approach provides several benefits:
- Reduced repetition of user and reference information.
- Improved consistency of emergency contact records.
- Clear relationships between SOS events and notifications.
- Improved management of statistical indicators and data sources.
- Historical AI pricing management.
- Easier database maintenance and SQL analysis.
- Improved support for database integrity and security controls.
## 13. Current Status and Limitations
The normalization process has been completed at the database design stage.
The assessment is based on the identified functional dependencies and the reviewed relational database structure.
Controlled denormalization has been documented rather than incorrectly claiming that every table satisfies Third Normal Form.
The database has not yet been deployed, and its constraints, triggers, relationships and security policies have not been practically tested.
These mechanisms will require verification during Day 3 before the database can be considered operational.
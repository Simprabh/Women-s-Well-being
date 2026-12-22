# SafeStride – Database Normalization
**Development Stage:** Days 7–8 – Final Database Verification  
**Database:** PostgreSQL through Supabase  
**Last Updated:** December 9, 2026
**Status:** Operational prototype; design-level normalization assessment updated.
**Application Tables:** 12
**Total Attributes:** 148
## 1. Introduction
Database normalization is the process of organizing information into related tables to reduce unnecessary data repetition and improve data consistency.
During the development of SafeStride, normalization principles were applied to organize user information, emergency contacts, SOS events, health records, GBV statistics and AI monitoring information.
The database design considers First Normal Form (1NF), Second Normal Form (2NF) and Third Normal Form (3NF).
All illustrative examples used in this document are fictional. Practical verification results are identified separately.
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
| ai_evaluations | Structured evaluation snapshot with controlled denormalization; strict 1NF/3NF not claimed |
The original Day 2 assessment identified ten tables as broadly satisfying 3NF. Following Migration 003, nine tables retain that provisional assessment and three contain controlled denormalization. This is a design-level assessment, not a formal proof based on an exhaustive inventory of candidate keys and functional dependencies.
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
### 10.3 AI Evaluations – Day 6

Migration 003 adds seven attributes to ai_evaluations and twelve to ai_usage. No new application tables or foreign-key relationships are introduced. The deployed schema contains 148 attributes compared with the original 129.

| Attribute | Reason for retention |
|---|---|
| dimension_results | JSONB snapshot of individual evaluation dimensions, methods, statuses and scores. |
| unassessed_dimensions | Array of identifiers for dimensions not assessed. |
| assessed_mandatory_count | Summary count of assessed mandatory criteria. |
| not_assessed_count | Summary count of unassessed criteria. |
| overall_score | Aggregate rubric score, subject to mandatory safety rules. |
| safety_failed | Summary flag for mandatory safety failure. |
| human_review_status | Explicit review state, distinct from automated scores. |

The evaluation identifier determines the snapshot and summary attributes. For new complete snapshots, the dimension results together with the applicable rubric determine the derived counts, unassessed identifiers and aggregate results. Human review status is not simply a calculated score. Historical rows may lack detailed snapshots, so these dependencies are conditional rather than universal.

JSONB and arrays are single PostgreSQL typed values, but contain multiple logical values. Under a strict atomic-value interpretation of 1NF, these repeating dimension structures would instead be represented in a separate relation. Therefore, the revised design does not claim strict 1NF or 3NF for this table. The choice is intentional: preserving an evaluation snapshot supports monitoring retrieval without introducing additional tables.

An illustrative normalized alternative would be an evaluation_dimensions table with a composite primary key (evaluation_id, dimension), a foreign key to ai_evaluations, and method, status, assessed, passed, score and max_score attributes. Summary counts could be calculated in queries or views. This is a proposed alternative only; it is not implemented.

Migration 003 uses fn_is_valid_evaluation_dimensions to validate the JSONB array, permit only seven approved properties, restrict dimension identifiers and prevent duplicate dimension entries. The recording RPC validates monitoring inputs and writes usage and evaluation records atomically. Database constraints protect score ranges and human-review states. These controls reduce inconsistency risks but do not establish that every derived value is independently recomputed by the database.

Human clinical accuracy remains unassessed until genuine qualified review. Missing assessment scores must not be interpreted as zero or as successful assessments.

### 10.4 AI Usage Extensions – Day 6

The twelve new ai_usage attributes describe request identity, selected topic, detected domain, Gemini invocation, response mechanism, finish reason, sanitized error category, citation count, privacy redaction, safety intervention, medical disclaimer verification and pricing status.

The selected topic and detected domain describe different facts and are not interchangeable. The partial unique index on (user_id, request_id) applies when request_id is not NULL; it supports request deduplication for identified users but is not an unconditional candidate key for all historical rows. The recording RPC also uses transaction-level locking.

The existing model and token-derived redundancy remains. Unavailable pricing and unavailable token measurements remain NULL; deterministic requests with no provider invocation can have genuine zero token consumption. The legacy gemini_invoked default of true is not independent proof that historical requests invoked Gemini.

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

Day 4 testing also demonstrated a deliberate cascading deletion trade-off: deleting a fictional emergency contact reduced contacts from 3 to 2 and notifications from 7 to 6, while SOS events remained at 3. This preserves referential integrity but removes associated notification history. Normalization alone does not determine the appropriate deletion policy.

### 11.4 Monitoring Consistency

Storing both detailed evaluation dimensions and summary counts creates a potential update anomaly if one changes without the other. Restricted function execution and atomic recording reduce this risk. The monitoring login had no direct SELECT, INSERT, UPDATE or DELETE privileges across the 12 application tables in the 48 tested permission checks. Authenticated retrieval is owner-scoped. Day 7 SQL role simulations and Day 8 authenticated REST checks provided additional isolation evidence. Exhaustive cross-user mutation and forced monitoring rollback testing remain outstanding.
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

The original normalization design was implemented in PostgreSQL during Day 3. Migration 001 strengthened SOS integrity during Day 4 without adding attributes. Migration 003 was deployed during Day 6 and added 19 attributes; superseded Migration 002 was not deployed. Migration 004 strengthened SOS function permissions and contact column grants without changing attributes or relationships.

| Component | Day 2 | Final (Days 7–8) |
|---|---:|---:|
| Application tables | 12 | 12 |
| Attributes | 129 | 148 |
| Documented relationships | 12 | 12 |
| Tables provisionally assessed as 3NF | 10 | 9 |
| Tables with controlled denormalization | 2 | 3 |

Practical verification includes emergency contact CRUD, SOS rollback, cascading deletion, and persistent recording of two deterministic assistant requests with their associated evaluations. Each of the two evaluations had five assessed mandatory dimensions and six unassessed dimensions. The final local application suite passed 68 of 68 automated tests; these include mocked behaviour and are not a formal normalization proof.

Firestore uses a document-oriented model for public educational resources. Relational normal forms are not directly imposed on its five collections. Document validation, stable resource identifiers and controlled publication address consistency in that separate store.

The assessment remains based on identified dependencies and the reviewed design. A UUID primary key alone does not establish 3NF; alternate candidate keys, conditional dependencies and derived values must also be considered. In particular, the nine unchanged table assessments have not been independently re-proven against every live constraint. Simultaneous concurrency, forced monitoring rollback and remaining cross-user security scenarios remain pending. No schema changes are proposed for immediate deployment by this document.

### 13.1 Final integrity and normalization verification

Migration 004 restricts direct authenticated SOS mutations and routes creation and terminal status transitions through controlled SECURITY DEFINER functions. Contact column grants protect ownership. These controls strengthen consistency without changing functional dependencies or normal forms.

Day 7 database integrity testing reported 42 passed, zero failed and four deferred scenarios. The security suite reported ten passed, zero failed and four deferred scenarios using SQL role simulations. SQL competency testing passed all 25 scenarios (11 read-only and 14 transactional), including joins, aggregation, NULL handling, CRUD and rollback. Day 8 additionally passed nine authenticated REST checks; some empty-result checks lacked independently confirmed target fixtures. These results support the tested integrity controls, not a formal proof of normalization or exhaustive security.

The final application cost estimator retains NULL for unavailable verified pricing rather than assuming zero expenditure from a free-tier configuration. Mixed-model requests without attributable pricing also remain unpriced. Missing token measurements are not replaced with zero. The 22 synthetic AI benchmark scenarios are separate from live monitoring records and do not require new relational tables.

The final ETL dry run corrected demographic classification without changing the gbv_statistics schema or writing new records. The existing 1,204 approved observations remain stored. Ambiguous demographic metadata is quarantined for review; the dry run does not establish row-level reconciliation of all imported observations.

## 14. Conclusion

SafeStride applies normalization to separate user, safety, statistical, pricing and monitoring information while retaining documented redundancy where ownership enforcement or monitoring snapshots require it. The current design balances relational consistency with application requirements. The revised assessment does not claim that every table satisfies Third Normal Form.


---

## 15. Days 9–10 – Normalization implications

The functional safety schema separates session lifecycle, repeated location observations, sharing authorizations, verification attempts and contact invitations into distinct entities. Representative functional dependencies are session ID → session lifecycle attributes; update ID → observation attributes; (tracking_session_id, client_event_id) → location observation; sharing token ID → sharing authorization attributes; invitation ID → invitation lifecycle attributes. These dependencies follow the declared keys and unique constraints in migrations 005 and 006.

Repeated user_id values on child tables are intentional ownership redundancy: composite foreign keys prevent a child from referencing another user's parent record. Recipient verification metadata on emergency_contacts provides current eligibility while invitation records preserve the invitation lifecycle. These design choices support access control and operational queries but require consistency enforcement. A fresh formal normal-form assessment of every new table has not been completed; the historical normalization classifications are not silently extended to the new schema. The reported live total is 17 tables and 218 attributes.

---

## 16. Prompt 38 – Final Submission Normalization Synthesis

The complete 17-table, 218-attribute normalization assessment, anomaly analysis (insertion, update, deletion, and the `sos_notifications` `ON DELETE CASCADE` history trade-off), and controlled denormalization matrix (`sos_notifications`, `ai_usage`, `ai_evaluations`, `emergency_contacts`, and composite-FK `user_id` repetition) are consolidated in `FINAL_TECHNICAL_REPORT.md` (§5) and `ACADEMIC_DEFENCE_GUIDE.md` (§Q5–Q6).

---

## Migration 010 normalization

Private wellness daily observations have a UUID primary key and alternate candidate key (user_id, log_date); metrics depend on the complete record key and have no cross-user dependencies. The chat transcript uses intentional bounded JSONB snapshot storage, preserving message order and source citations atomically rather than modelling reusable message entities. This is a controlled document-style design choice, not a claim that embedded messages form separate normalized relations. The personal table is separate from the pre-existing synthetic-only table to preserve data provenance and privacy.

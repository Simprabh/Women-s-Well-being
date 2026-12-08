# SafeStride – AI Agentic Output Evaluation
## Project Information
- Project: Women's Safety and Well-being
- Application: SafeStride
- AI Development Tool: Google AI Studio
# Evaluation of Prompt 1
## Strengths
I loved how it detailed a three-tier system architecture
It met all the seven required application modules that I had listed
It ran for 29 seconds for the first prompt
It got the following correct:
- PostgreSQL relational database
- Firebase Firestore NoSQL database
- Email registration and authentication
- Primary and foreign keys
- Database normalization (3NF)
- Database security and access control
- Organized project folder structure
- Eight-day development roadmap
## Areas for improvement
- Called the webpage Hersafe instead of SafeStride
- There is no way for me to measure token minimization.
- ETL pipeline is missing
- There is no dedicated file for demonstrating SQL queries
- Storing sensitive conversations, health records and survivor safety plans creates privacy risks.
- I set a timeline for 8 days because I know it may take longer as I may work on errors, however, Google AI studios has already placed database connections, authentication and website development all on Day 1 which I will have to rectify in my next prompt.
## Summary
| Evaluation criterion | Initial result |
|---|---|
| Understanding project requirements | Good |
| Database architecture | Good |
| Technical organization | Good |
| Completeness | Needs improvement |
| Privacy and security | Needs improvement |
| Token optimization | Missing |
| AI monitoring framework | Missing |
| Overall decision | Approved with corrections |
# Evaluation of prompt 2
It performed better in my opinion, it corrected the mistakes it had made and run for 3 mins 54 seconds
| Initial AI mistake | Human intervention | Reported outcome |
|---|---|---|
| Used HerSafe instead of Safestride | Corrected the project name | Name updated |
| Omitted AI monitoring | Requested evaluation tables | Architecture updated |
| Omitted token monitoring | Requested token and cost tracking | Architecture updated |
| Missing ETL pipeline | Requested data integration | ETL added to plan |
| Requested database credentials prematurely | Instructed it to focus on frontend development | Standalone preview enabled |
| Potential privacy risks | Requested privacy-by-design safeguards | Privacy design improved |
# Evaluation of Prompt 3
## Strengths
It ran for 35 seconds.
I liked how it reviewed the nine database entities I had initially proposed and identified additional entities that could improve the database design.
It got the following correct:
- Identified the purpose of each database entity.
- Explained the relationships between the proposed entities.
- Maintained PostgreSQL as the primary relational database.
- Maintained Firebase Firestore for public educational resources.
- Recommended a verified_sources table.
- Separated Supabase Authentication from the application tables.
- Preserved the existing frontend.
## Areas for improvement
- Proposed a user_learning_progress table that was outside my original project scope.
- Suggested storing GBV helplines in PostgreSQL when they could be managed through Firestore.
- Required stronger ownership restrictions for SOS notifications.
- Required additional privacy considerations for health and emergency records.
- Required more detailed AI evaluation and token monitoring attributes.
## Summary
| Evaluation criterion | Initial result |
|---|---|
| Understanding database requirements | Good |
| Entity identification | Good |
| Project scope management | Needs improvement |
| Privacy and security | Needs improvement |
| Database relationships | Good |
| Overall decision | Approved with corrections |

# Evaluation of Prompt 4

It ran for 77 seconds.

It performed well in developing the detailed structure of the 10 approved database tables. However, I identified several issues that required further correction.

## Strengths

- Provided detailed table attributes and PostgreSQL data types.
- Identified primary and foreign keys.
- Established relationship cardinalities.
- Included database constraints and default values.
- Included accuracy and completeness in AI evaluation.
- Improved ownership restrictions for SOS notifications.
- Included additional ETL monitoring attributes.

## Areas for improvement

- Assigned default health measurements that could be mistaken for actual recorded values.
- Did not adequately distinguish unavailable token measurements from zero token consumption.
- Required improvements in the calculation of estimated AI costs.
- Assigned source verification dates without actual verification.
- Required stronger validation of GBV percentage values.
- Repeated statistical indicator information within gbv_statistics.
- Required further explanation of the normalization implications of duplicated user identifiers.
- Required improvements in ETL status and record-count validation.

## Summary

| Evaluation criterion | Result |
|---|---|
| Attribute identification | Good |
| Data type selection | Good |
| Database relationships | Good |
| Data integrity | Needs improvement |
| Default values | Needs improvement |
| AI token monitoring | Needs improvement |
| Normalization | Needs improvement |
| Overall decision | Approved with corrections |

# Evaluation of Prompt 5

It ran for 75 seconds.

I was impressed by how it identified the need for two additional tables to improve database normalization. This increased the number of application tables from 10 to 12.

## Strengths

- Introduced gbv_indicators to reduce repetition of statistical definitions.
- Introduced ai_model_pricing to support historical AI pricing.
- Explained First, Second and Third Normal Forms.
- Provided fictional examples of database normalization.
- Improved the distinction between missing measurements and actual zero values.
- Improved demonstration-mode restrictions.
- Identified intentional redundancy in sos_notifications.

## Areas for improvement

- Did not sufficiently prevent inconsistencies between model_id and pricing_id.
- Composite foreign keys alone did not prevent unauthorized changes to ownership attributes.
- Required stronger protection of historical AI pricing records.
- ETL constraints did not adequately accommodate interrupted or failed processes.
- Incorrectly assessed ai_usage as satisfying 3NF.
- Did not provide the complete raw Mermaid ERD source code that I requested.

## Summary

| Evaluation criterion | Result |
|---|---|
| Database normalization | Good |
| Identification of additional entities | Good |
| Data redundancy reduction | Good |
| Historical pricing management | Needs improvement |
| Ownership protection | Needs improvement |
| ERD delivery | Incomplete |
| Overall decision | Approved with corrections |

# Evaluation of Prompt 6

It ran for 105 seconds, equivalent to 1 minute and 45 seconds.

It performed better in addressing the normalization and database integrity issues identified in the previous prompt.

| Initial AI weakness | Human intervention | Reported outcome |
|---|---|---|
| Potential inconsistency between model_id and pricing_id | Requested stronger relationship constraints | Composite foreign key introduced |
| Ownership attributes could be modified | Requested ownership restrictions | Immutability restrictions introduced |
| Historical pricing could be modified | Requested historical pricing protection | Historical pricing rules improved |
| ETL constraints did not accommodate failed processes | Requested flexible record-count validation | ETL constraints revised |
| Incorrect normalization assessment | Requested reassessment of functional dependencies | Controlled denormalization documented |
| Incomplete database documentation | Requested final design and data dictionary | Detailed database documentation provided |

## Areas for improvement

- Required restrictions against overlapping AI pricing periods.
- Required protection of GBV indicator measurement units.
- Required stronger validation of successful ETL operations.
- Required automatic consistency between token totals and reconciliation status.
- Required stronger separation between fictional and verified information.
- Required more specific public database access restrictions.
- Raw Mermaid ERD source code was still missing.

## Summary

| Evaluation criterion | Result |
|---|---|
| Relational database design | Good |
| Data dictionary | Good |
| Normalization assessment | Good |
| Database integrity | Improved |
| Privacy and security | Improved |
| ERD delivery | Incomplete |
| Overall decision | Approved with implementation corrections |

# Evaluation of Prompt 7

It ran for 133 seconds, equivalent to 2 minutes and 13 seconds.

I liked how it organized the database implementation into five separate files rather than placing all database operations in one file.

## Strengths

It generated the following files:

- schema.sql
- security_policies.sql
- seed_data.sql
- showcase_queries.sql
- DATABASE_TESTING.md

It also got the following correct:

- Maintained the approved 12-table database structure.
- Included primary keys, foreign keys and database constraints.
- Prepared Row-Level Security policies.
- Generated fictional sample data.
- Included practical SQL queries relevant to IT505.
- Prepared database testing procedures.
- Maintained the restrictions against live database connections and SQL execution.

## Areas for improvement

After reviewing the five generated files individually, I identified several issues that required correction.

| File | Identified weaknesses |
|---|---|
| schema.sql | Insufficient separation of fictional pricing and actual AI usage, incomplete cost validation and insufficient synthetic-data restrictions. |
| security_policies.sql | Excessively broad permission changes, potential RLS permission errors and insufficient protection of system-managed attributes. |
| seed_data.sql | Assumed fixed authentication UUIDs and required improvements in repeatable execution. |
| showcase_queries.sql | Required better synthetic-data filtering, missing measurement reporting and clearer expected results. |
| DATABASE_TESTING.md | Required more comprehensive tests covering database integrity, access restrictions and account deletion. |

The AI also failed to provide the complete raw Mermaid ERD source code despite repeated instructions.

## Summary

| Evaluation criterion | Result |
|---|---|
| SQL script organization | Good |
| Database schema generation | Good |
| Database security | Needs improvement |
| Fictional sample data | Needs improvement |
| SQL showcase queries | Good with corrections |
| Database testing framework | Needs improvement |
| Overall decision | Approved with corrections |

# Evaluation of Prompt 8

It ran for 348 seconds, equivalent to 5 minutes and 48 seconds.

This was the longest prompt execution during Day 2 because it involved corrections across all five generated database files.

Rather than submitting separate prompts for each file, I reviewed all five files and consolidated the identified weaknesses into one corrective prompt.

| Initial AI weakness | Human intervention | Reported outcome |
|---|---|---|
| Actual AI usage could reference fictional pricing | Requested pricing isolation | Fictional pricing restrictions introduced |
| Missing token measurements could be incorrectly interpreted | Requested preservation of NULL values | Token measurement handling improved |
| Estimated AI costs required validation | Requested historical pricing-based calculations | Cost calculation and validation introduced |
| SOS location labels were insufficiently restricted | Requested approved fictional labels | Demonstration restrictions strengthened |
| PCOS synthetic-data restrictions were insufficient | Requested database-level enforcement | Synthetic-only restrictions introduced |
| Database permissions were excessively broad | Requested SafeStride-specific permissions | Permission scope improved |
| Public statistics could remain visible after source verification changed | Requested continuous verification checks | Public access policies revised |
| Seed data assumed fixed authentication UUIDs | Requested actual test account identifiers | Authentication UUID lookup introduced |
| Fictional and actual AI telemetry could be combined | Requested separate reporting | Synthetic-data filtering introduced |
| Database testing coverage was incomplete | Requested additional and expanded tests | Testing framework expanded to 17 planned cases |

## Areas for improvement

- The complete raw Mermaid ERD source code was still not provided.
- The generated SQL scripts require practical execution and verification.
- Row-Level Security policies require testing with different authenticated users.
- Repeatable seed data execution requires verification.
- Actual AI token consumption and API expenditure remain unavailable.
- The database testing documentation requires final verification before implementation.

## Summary

| Evaluation criterion | Result |
|---|---|
| Understanding corrective instructions | Good |
| Database integrity | Improved |
| Privacy and security | Improved |
| AI monitoring framework | Improved |
| SQL query preparation | Improved |
| Database testing coverage | Improved |
| ERD delivery | Incomplete |
| Practical database testing | Not yet tested |
| Overall decision | Approved for implementation and testing |

# Day 2 AI Evaluation Summary

| Prompt | Execution time | Overall decision |
|---|---:|---|
| Prompt 3 | 35 seconds | Approved with corrections |
| Prompt 4 | 77 seconds | Approved with corrections |
| Prompt 5 | 75 seconds | Approved with corrections |
| Prompt 6 | 105 seconds | Approved with implementation corrections |
| Prompt 7 | 133 seconds | Approved with corrections |
| Prompt 8 | 348 seconds | Approved for implementation and testing |
| **Total** | **773 seconds** | |

The total reported execution time for Day 2 was 12 minutes and 53 seconds.

The average execution time was approximately 128.83 seconds per prompt.

During Day 2, I evaluated the AI-generated outputs through human review and corrective prompting. I identified weaknesses in database normalization, data integrity, security, privacy, token monitoring and testing coverage.

Although the AI-generated outputs improved following my interventions, execution time alone cannot determine token consumption or financial expenditure.

Actual input tokens, output tokens and API costs were not available. Therefore, I cannot make numerical claims about token savings or cost reduction.

The final database design was approved for implementation and testing during Day 3, rather than approved for production deployment.

# Evaluation of Prompt 9 – Retrospective Day 3 Evaluation

Execution time: 358 seconds (5 minutes 58 seconds).

This entry is reconstructed from documented Day 3 results rather than presented as a contemporaneous evaluation. Supabase authentication and PostgreSQL connectivity were implemented, including registration, email confirmation, profile creation, protected routes and profile retrieval and updating. Seven scoped security checks covered own-profile access, cross-user read/update/delete restrictions, protected system attributes, AI usage permissions and anonymous access. Password recovery email receipt was confirmed, but completion of password reset was not independently verified. Remaining SQL showcase and broader security tests were deferred. No actual development token or cost measurements were available.

**Decision:** Approved within the documented Day 3 testing scope.

# Evaluation of Prompt 10

It ran for 282 seconds, equivalent to 4 minutes and 42 seconds.

I liked how it connected the existing emergency contact and SOS interfaces to PostgreSQL without changing the overall application design.

## Strengths

- Replaced placeholder emergency contacts with persistent PostgreSQL records.
- Implemented all four CRUD operations for emergency contacts.
- Implemented seven authenticated backend API endpoints.
- Included contact activation and deactivation.
- Maintained the maximum of five emergency contacts per user.
- Implemented demonstration SOS events and simulated notifications.
- Included SOS resolution, cancellation and historical record retrieval.
- Maintained the existing authentication and Row-Level Security architecture.
- Proposed a PostgreSQL function for atomic SOS creation.
- Maintained the restrictions against real emergency alerts and GPS collection.

## Areas for improvement

- Included a non-atomic fallback that could create incomplete SOS records if notification insertion failed.
- Required stronger protection against duplicate active SOS events.
- Did not explicitly reject NULL demonstration area labels in the proposed SQL function.
- Required stronger protection against modification of historical SOS timestamps.
- Required further assessment of direct PostgREST access permissions.
- The proposed SQL migration required human review before execution.
- The implemented functionality required practical testing with authenticated users.

## Summary

| Evaluation criterion | Result |
|---|---|
| Understanding project requirements | Good |
| Emergency contact management | Good |
| Database integration | Good |
| SOS functionality | Good with corrections |
| Transaction atomicity | Needs improvement |
| Database integrity | Needs improvement |
| Privacy and security | Needs improvement |
| Overall decision | Approved with corrections |

# Evaluation of Prompt 11

It ran for 120 seconds, equivalent to 2 minutes.

It performed better in addressing the transaction integrity and database security weaknesses that I identified in the previous prompt.

Rather than submitting separate prompts for each weakness, I consolidated the required corrections into one prompt.

| Initial AI weakness | Human intervention | Reported outcome |
|---|---|---|
| Non-atomic SOS fallback | Requested exclusive use of the PostgreSQL RPC function | Non-atomic fallback removed |
| SOS function unavailable before migration | Requested appropriate error handling | HTTP 503 response introduced |
| NULL demonstration area labels | Requested explicit NULL validation | NULL values rejected |
| Potential duplicate active SOS records | Requested a pre-migration duplicate check | Duplicate record validation introduced |
| Completed SOS events could be modified | Requested stronger lifecycle restrictions | Invalid status transitions restricted |
| Historical timestamps could be modified | Requested timestamp immutability | Timestamp protection introduced |
| Integration status could be misleading | Requested accurate status descriptions | Migration-dependent functionality clearly identified |
| Direct database access limitations | Requested further security assessment | Remaining permission weaknesses documented |

I reviewed the corrected SQL migration and manually executed it in Supabase after approving the proposed changes.

I subsequently verified the installation of the following database components:

- fn_trigger_demo_sos
- fn_enforce_sos_status_transition
- uq_sos_events_one_active_per_user
- trg_sos_events_status_transition

## Practical Verification

After executing the migration, I conducted manual application and database testing to evaluate the corrected AI-generated implementation.

| Functionality tested | Actual result |
|---|---|
| Emergency contact creation | Passed |
| Emergency contact retrieval | Passed |
| Emergency contact update | Passed |
| Emergency contact deletion | Passed |
| Contact activation and deactivation | Passed |
| Data persistence | Passed |
| Demonstration SOS creation | Passed |
| Simulated notification generation | Passed |
| Inactive contact exclusion | Passed |
| SOS resolution and cancellation | Passed |
| SOS history retrieval | Passed |
| Cascading deletion | Passed |
| Application-level user isolation | Passed |
| Database-level RLS read isolation | Passed |
| Sequential duplicate SOS prevention | Passed |
| Invalid status transition prevention | Passed |
| Historical timestamp protection | Passed |
| Unauthorized RPC execution rejection | Passed |
| Atomic transaction rollback | Passed |

I was particularly impressed by the atomic transaction implementation because I was able to simulate a notification insertion failure and verify that PostgreSQL did not retain an incomplete SOS event.

The database retained four SOS events and seven simulated notifications following the failed transaction. I also confirmed that the original INSERT permission was restored.

## Areas for improvement

- Direct PostgREST permissions still allow authenticated users to perform certain operations outside the atomic SOS function.
- Simultaneous concurrency testing remains outstanding.
- Comprehensive cross-user write testing remains outstanding.
- Additional validation and zero-active-contact scenarios require testing.
- The pre-migration HTTP 503 behaviour was not independently tested.
- The reported TypeScript and production build results were not independently reproduced.
- Actual AI token consumption and API expenditure remain unavailable.

## Summary

| Evaluation criterion | Result |
|---|---|
| Understanding corrective instructions | Good |
| Emergency contact management | Good |
| Database integration | Good |
| Transaction atomicity | Improved and tested |
| Database integrity | Improved and tested |
| Row-Level Security | Verified for tested read operations |
| Privacy and security | Improved |
| Practical database testing | Passed within the tested scope |
| Overall decision | Approved following manual testing |

# Evaluation of Prompt 12

It ran for 67 seconds, equivalent to 1 minute and 7 seconds.

It performed well in updating the application integration status after I successfully executed the SQL migration and completed the planned Day 4 manual tests.

## Strengths

- Removed outdated migration approval messages.
- Updated the dashboard and sidebar integration status.
- Updated the migration header to reflect the execution date.
- Reported that the executable SQL remained unchanged.
- Distinguished manually verified deployment information from runtime health checks.
- Retained HTTP 503 handling when the PostgreSQL RPC function is unavailable.
- Maintained Demonstration Mode restrictions.
- Preserved the planned scope of Days 5 and 6.
- Reported successful TypeScript compilation and production build.

I manually refreshed the application and confirmed that the sidebar displayed "Day 4: Contacts & Demo SOS Active" and the dashboard displayed "Day 4 Integration Status — Demonstration Mode Active."

## Areas for improvement

- The public health endpoint does not perform a live authenticated database RPC check.
- The reported TypeScript and production build results were not independently reproduced.
- The reported preservation of executable SQL was not independently verified through file comparison.
- Direct PostgREST access hardening remains outstanding.
- Comprehensive security and simultaneous concurrency testing remain outstanding.
- Actual AI token consumption and API expenditure remain unavailable.

## Summary

| Evaluation criterion | Result |
|---|---|
| Understanding corrective instructions | Good |
| Application status accuracy | Good |
| Integration status reporting | Good |
| Project scope management | Good |
| Demonstration Mode restrictions | Maintained |
| Visual verification | Passed |
| Overall decision | Approved following visual verification |

# Day 4 AI Evaluation Summary

| Prompt | Execution time | Overall decision |
|---|---:|---|
| Prompt 10 | 282 seconds | Approved with corrections |
| Prompt 11 | 120 seconds | Approved following manual testing |
| Prompt 12 | 67 seconds | Approved following visual verification |
| **Total** | **469 seconds** | |

The total reported execution time for Day 4 was 7 minutes and 49 seconds.

The average execution time was approximately 156.33 seconds per prompt.

During Day 4, I evaluated the AI-generated outputs through human review, corrective prompting, manual application testing and practical PostgreSQL testing.

I identified weaknesses in transaction atomicity, database integrity, timestamp protection and database access permissions.

Rather than submitting individual prompts for every identified weakness, I consolidated the required corrections into one corrective prompt to reduce unnecessary interactions with the AI agent.

The practical testing demonstrated that the corrected implementation supported emergency contact CRUD operations, persistent database storage, simulated SOS notifications, cascading deletion, Row-Level Security read isolation and atomic transaction rollback.

However, simultaneous concurrency testing, comprehensive security testing and direct PostgREST access hardening remain outstanding and are scheduled for Day 7.

Although I reduced unnecessary interactions through consolidated prompting, actual input tokens, output tokens and API costs were not available. Therefore, I cannot make numerical claims about token savings or financial expenditure.

# Cumulative AI Evaluation Summary

| Development day | Number of prompts | Total execution time |
|---|---:|---:|
| Day 1 | 2 | 263 seconds |
| Day 2 | 6 | 773 seconds |
| Day 3 | 1 | 358 seconds |
| Day 4 | 3 | 469 seconds |
| **Total** | **12** | **1,863 seconds** |

The cumulative reported AI execution time across the first four development days was 31 minutes and 3 seconds.

The Day 4 implementation was approved for continued development within the demonstration environment rather than approved for production deployment.
# Day 5 – AI Evaluation: Firestore Integration and External ETL Pipeline

**AI development tool:** Google AI Studio

**Evaluation dates:** December 6–7, 2026

## Evaluation Objectives

During Day 5, I evaluated the ability of the AI agent to implement a complementary NoSQL database, integrate external data sources, develop a Python ETL pipeline and maintain the security and integrity of the existing SafeStride application.

I evaluated the generated outputs using the following criteria:

- Understanding of project requirements.
- Technical accuracy.
- Database compatibility.
- Data quality and integrity.
- Security and privacy.
- Functional correctness.
- Error handling.
- Source verification.
- Maintainability.
- Testing and documentation.
- Efficient use of AI interactions.

I combined AI-generated implementation reports with human review, local Python testing, practical database operations and live application testing.

# Evaluation of Prompt 13

It ran for 328 seconds, equivalent to 5 minutes and 28 seconds.

The AI agent performed well in implementing the initial Firebase Firestore integration and connecting the existing educational resource pages to the backend.

## Strengths

- Implemented Firebase Admin SDK integration.
- Maintained Supabase as the existing authentication provider.
- Introduced five Firestore collection schemas.
- Implemented authenticated educational resource API endpoints.
- Introduced application-level document validation.
- Supported category filtering and language filtering.
- Introduced document pagination.
- Implemented loading, empty and error states.
- Preserved the existing PostgreSQL architecture.
- Maintained the distinction between private user information and public educational resources.
- Created Firestore technical documentation.
- Reported seven successful automated Firestore tests.
- Reported successful TypeScript compilation and application build.

## Areas for improvement

- The initial documentation required clearer separation between read-only application credentials and ETL writer credentials.
- Additional composite indexes were required to support the proposed queries.
- Pagination cursor validation required improvement.
- Source URL validation required further strengthening.
- The relationship between technical document validation and human source verification required clarification.
- Live Firestore connectivity had not yet been established.
- The automated tests did not independently demonstrate successful live database retrieval.
- Actual AI token consumption and API expenditure were unavailable.

## Human Intervention

I reviewed the generated Firestore architecture, document structures, authentication requirements and security configuration.

I identified the need for stronger access restrictions, improved pagination and explicit composite index configuration before connecting the application to the live Firestore database.

I consolidated these requirements into a corrective prompt.

## Summary

| Evaluation criterion | Result |
|---|---|
| Understanding project requirements | Good |
| Firestore architecture | Good |
| Backend integration | Good |
| Frontend integration | Good |
| Authentication preservation | Good |
| Database security | Required improvement |
| Document validation | Required improvement |
| Pagination | Required improvement |
| Automated testing | 7/7 passed, AI-reported |
| Live database connectivity | Not yet verified |
| Overall decision | Approved with corrections |

# Evaluation of Prompt 14

It ran for 217 seconds, equivalent to 3 minutes and 37 seconds.

The AI agent performed well in addressing the identified Firestore security, validation, indexing and pagination weaknesses.

## Strengths

- Clarified the distinction between Firebase client security rules and Google Cloud IAM permissions.
- Recommended a read-only application service account.
- Separated application retrieval permissions from controlled ETL loading permissions.
- Strengthened source URL validation.
- Improved optional contact field validation.
- Introduced stronger pagination cursor checks.
- Improved pagination continuation when retrieved documents failed validation.
- Generated 20 composite indexes.
- Introduced deterministic document identifier requirements.
- Improved frontend handling of excluded and unavailable resources.
- Updated the Firestore technical documentation.
- Reported nine successful automated Firestore tests.
- Reported successful TypeScript compilation and application build.

## Areas for improvement

- Technical validation cannot independently establish whether a resource is factually accurate.
- Automated tests were primarily based on mocked or synthetic data.
- The index configuration required manual deployment.
- Firebase credentials required secure manual configuration.
- Live database connectivity still required practical verification.
- Long-lived service account credentials require careful management and eventual rotation or revocation.
- Actual AI token consumption and API expenditure were unavailable.

## Human Intervention

I reviewed the generated index configuration and confirmed that it contained 20 composite indexes across the five approved collections.

I created a dedicated Firebase service account and assigned the Cloud Datastore Viewer role.

I configured the service account credentials through Google AI Studio Secrets.

I installed the Firebase CLI, authenticated my Firebase account and deployed the approved index configuration.

All 20 composite indexes were reported as successfully enabled.

I also tested the application pages and reviewed the backend health endpoint.

The health endpoint reported successful Firebase Admin SDK initialization and verified live Firestore connectivity.

An unpublished fictional awareness document was excluded from the live resource catalogue as intended.

## Summary

| Evaluation criterion | Result |
|---|---|
| Understanding corrective instructions | Good |
| Least-privilege access | Improved |
| Document validation | Improved |
| Pagination | Improved |
| Index configuration | 20 indexes deployed |
| Automated testing | 9/9 passed, AI-reported |
| Live Firestore connectivity | Verified |
| Fictional resource exclusion | Passed |
| Overall decision | Approved following practical verification |

# Evaluation of Prompt 15

It ran for 224 seconds, equivalent to 3 minutes and 44 seconds.

The AI agent implemented the initial Python ETL pipeline for processing external statistical datasets, clinical research information and educational resources.

## Strengths

- Created an organized and modular ETL directory.
- Supported CSV, JSON and Excel data formats.
- Introduced dataset-specific processing adapters.
- Implemented data extraction and transformation functions.
- Introduced missing-value and duplicate-record validation.
- Implemented numerical and reporting-year validation.
- Introduced source verification requirements.
- Separated individual clinical data from supplementary research information.
- Introduced deterministic document identifier generation.
- Implemented structured ETL processing reports.
- Prevented automatic database writes during initial processing.
- Updated Git ignore rules to protect raw datasets and generated outputs.
- Reported six successful Python ETL tests.

## Areas for improvement

- The initial measurement-unit mappings were insufficient for the World Bank dataset.
- Potentially valid statistical observations were rejected because their measurement units were unsupported.
- Statistical relevance and demographic classification required further review.
- UNODC crime classifications required more detailed approval controls.
- Individual clinical data privacy controls required strengthening.
- ETL reporting did not sufficiently distinguish data quality failures from policy exclusions and records awaiting approval.
- The AI Studio tests used synthetic fixtures rather than the actual external datasets.
- Actual AI token consumption and API expenditure were unavailable.

## Human Intervention

I installed the required Python libraries locally and executed the ETL pipeline using actual external datasets.

The initial local processing covered 80,132 records.

| Dataset | Extracted records |
|---|---:|
| World Bank violence statistics | 45,143 |
| UNODC violent and sexual crime statistics | 34,974 |
| Supplementary PCOS clinical data | 15 |
| **Total** | **80,132** |

The initial World Bank processing identified 16,476 structurally valid observations.

I reviewed the rejection reasons and identified weaknesses in measurement-unit standardization and statistical classification.

I did not approve immediate database loading.

Instead, I requested corrective improvements to the ETL implementation.

## Summary

| Evaluation criterion | Result |
|---|---|
| Understanding ETL requirements | Good |
| Code organization | Good |
| Data extraction | Good |
| Data transformation | Required improvement |
| Measurement-unit validation | Required improvement |
| Statistical classification | Required improvement |
| Privacy controls | Required improvement |
| Automated testing | 6/6 passed, AI-reported |
| Actual dataset testing | Identified weaknesses |
| Overall decision | Approved with corrections |

# Evaluation of Prompt 16

The original prompt instructions, implementation results and execution duration have not been sufficiently confirmed in the available development records.

I retained this entry to preserve the established prompt numbering.

I did not assign an evaluation score, execution duration or implementation outcome without supporting evidence.

# Evaluation of Prompt 17

It ran for 324 seconds, equivalent to 5 minutes and 24 seconds.

The AI agent addressed several weaknesses identified during the initial local ETL processing.

## Strengths

- Introduced detailed measurement-unit frequency reports.
- Improved the handling of conflicting indicator metadata.
- Introduced configurable country classification.
- Introduced statistical indicator approval controls.
- Improved UNODC statistical classification reporting.
- Introduced audited Excel-to-CSV staging.
- Strengthened clinical identifier detection.
- Required provenance and reuse confirmation before individual clinical data processing.
- Introduced small-cell suppression for sensitive aggregate health statistics.
- Separated database payloads from staging metadata.
- Introduced separate ETL record classifications.
- Implemented record-count reconciliation.
- Distinguished local processing from database loading.
- Reported nine successful automated Python ETL tests.

## Areas for improvement

- Several important World Bank measurement units remained unsupported.
- Some potentially valid observations continued to be classified as data quality rejections.
- UNODC approval combinations required explicit reporting-source inclusion.
- Supplementary PCOS column names retained certain formatting tags.
- Controlled PostgreSQL loading plans required further development.
- Actual external datasets required additional local testing.
- Actual AI token consumption and API expenditure were unavailable.

## Human Intervention

I replaced the local ETL implementation with the corrected version and executed the automated tests.

The local Python test suite completed successfully with nine tests passing.

I then processed the three external datasets again.

The World Bank structurally valid observation count increased from 16,476 to 20,546.

| Metric | Initial processing | Corrected processing |
|---|---:|---:|
| World Bank records extracted | 45,143 | 45,143 |
| Structurally valid observations | 16,476 | 20,546 |
| Additional structurally valid observations | - | 4,070 |
| Database records loaded | 0 | 0 |

The number of structurally valid observations increased by approximately 24.70%.

This improvement resulted from changes in validation and classification rules. It does not independently establish that the underlying dataset became more accurate.

The local reports demonstrated that additional corrections were still required before database loading.

## Summary

| Evaluation criterion | Result |
|---|---|
| Understanding corrective instructions | Good |
| Statistical classification | Improved |
| Measurement-unit handling | Improved but incomplete |
| Privacy protection | Improved |
| ETL reporting | Improved |
| Record-count reconciliation | Improved |
| Local automated testing | 9/9 passed |
| Actual dataset testing | Passed with outstanding limitations |
| Database loading readiness | Required improvement |
| Overall decision | Approved with further corrections |

# Evaluation of Prompt 18

It ran for 248 seconds, equivalent to 4 minutes and 8 seconds.

The AI agent implemented the final major ETL corrections and introduced controlled PostgreSQL loading plans.

## Strengths

- Introduced explicit measurement-unit mappings.
- Preserved female and male population denominators.
- Preserved relevant demographic classifications.
- Distinguished unsupported measurement units from genuine data quality failures.
- Introduced exact World Bank statistical indicator approval lists.
- Prioritized two intimate partner violence indicators.
- Improved UNODC statistical approval using reporting-source information.
- Preserved actual Excel worksheet row references.
- Corrected supplementary PCOS header formatting.
- Introduced controlled PostgreSQL loading plans.
- Validated database field types, lengths and numerical precision.
- Introduced foreign key resolution requirements.
- Introduced transactional loading procedures.
- Maintained the existing PostgreSQL database schema.
- Reported eleven successful automated Python ETL tests.
- Reported successful TypeScript compilation and application build.

## Areas for improvement

- Statistical source verification still required human review.
- Dataset reuse permissions could not be established through technical validation alone.
- The UNODC dataset required additional statistical classification and licensing approval.
- Individual PCOS dataset provenance and reuse permission remained unresolved.
- The controlled loading plans required manual review before execution.
- The AI agent could not independently confirm successful live database imports.
- Actual AI token consumption and API expenditure were unavailable.

## Human Intervention

I reviewed the corrected implementation and conducted further local ETL processing.

The corrected Python ETL implementation passed eleven automated tests during independent local verification.

The final general dry-run results were as follows:

| Metric | World Bank | UNODC | PCOS Supplementary |
|---|---:|---:|---:|
| Records extracted | 45,143 | 34,974 | 15 |
| Structurally valid | 40,206 | 0 | 15 |
| Data quality rejections | 52 | 0 | 0 |
| Awaiting human review | 40,206 | 34,974 | 0 |
| Policy exclusions | 4,885 | 0 | 15 |
| Prepared for loading | 0 | 0 | 0 |
| Records loaded | 0 | 0 | 0 |

The categories are not all mutually exclusive because structurally valid records can also be awaiting human approval.

## World Bank Validation Improvement

| Processing stage | Structurally valid observations |
|---|---:|
| Initial ETL implementation | 16,476 |
| First major corrective implementation | 20,546 |
| Final corrective implementation | 40,206 |

The final structurally valid observation count increased by 23,730 compared with the initial implementation.

The relative increase was approximately 144.03%.

This increase reflects improved measurement-unit support and changes in record classification. It should not be interpreted as a direct improvement in the accuracy of the original source data.

## Controlled PostgreSQL Import Evaluation

I selected two World Bank indicators for controlled database loading:

- SG.VAW.1549.ME.ZS
- SG.VAW.1549.LT.ME.ZS

Following source review and controlled SQL preparation, I executed two separate imports in Supabase.

| Import batch | Selected records | Loaded records | Rejected records |
|---|---:|---:|---:|
| Previous 12 months prevalence | 163 | 163 | 0 |
| Lifetime prevalence | 162 | 162 | 0 |
| **Total** | **325** | **325** | **0** |

Both imports were reported as successful during practical database testing.

The selected batch loading success rate was 100%.

This success rate applies only to the 325 approved statistical observations.

It does not represent the percentage of all extracted World Bank records imported into PostgreSQL.

I deferred the UNODC database import and individual PCOS dataset processing because their approval requirements remained outstanding.

## Summary

| Evaluation criterion | Result |
|---|---|
| Understanding corrective instructions | Good |
| Measurement-unit standardization | Significantly improved |
| Statistical classification | Improved |
| Database compatibility | Good |
| Source traceability | Improved |
| Privacy controls | Improved |
| Independent automated testing | 11/11 passed |
| Controlled PostgreSQL loading | 325 records successfully loaded |
| Selected batch loading success | 100% |
| Overall decision | Approved within the controlled import scope |

# Evaluation of Prompt 19

It ran for 272 seconds, equivalent to 4 minutes and 32 seconds.

The AI agent prepared candidate educational resources and introduced a controlled Firestore loading mechanism.

## Strengths

- Prepared five candidate educational resources.
- Used proposed sources from recognized public organizations.
- Organized candidate documents into separate JSON files.
- Maintained unpublished and unverified initial document states.
- Separated technical validation from human approval.
- Introduced controlled loading-plan generation.
- Introduced deterministic document identifier previews.
- Required separate writer credentials for live loading.
- Maintained the read-only application service account.
- Protected fictional demonstration resources.
- Introduced Firestore loading audit information.
- Reported twelve successful Python ETL tests.
- Reported ten successful Firestore-related automated tests.
- Reported successful TypeScript compilation and application build.

## Areas for improvement

- AI-generated resource summaries still required human factual review.
- The relevance of some proposed sources to specific educational categories required further assessment.
- Country-specific support information required clear geographical context.
- Technical validation did not independently establish source authenticity or medical accuracy.
- The automated loader required additional project-target verification.
- Sequential document writes required further consideration of partial-loading risks.
- The final automated test results were not all independently reproduced.
- Actual AI token consumption and API expenditure were unavailable.

## Candidate Resource Evaluation

| Collection | Proposed source | Publication outcome |
|---|---|---|
| awareness_articles | World Health Organization | Deferred |
| self_defence_resources | World Health Organization | Deferred |
| pcos_resources | National Health Service | Deferred |
| gbv_support_resources | United Kingdom Government | Deferred |
| helplines | Hilfetelefon Gewalt gegen Frauen | One document manually published |

The initial automated candidate validation results were reported as follows:

| Metric | Result |
|---|---:|
| Candidate documents | 5 |
| Structurally valid documents | 5 |
| Automatically approved documents | 0 |
| Documents blocked pending approval | 5 |
| Documents automatically loaded | 0 |

The structural validation success rate was 100%.

However, the automatic publication approval rate was 0%.

This was appropriate because technical document validity does not establish factual accuracy or publication authorization.

## Human Intervention

I reviewed the proposed resource catalogue and decided to limit the live Firestore demonstration to one public helpline.

I manually created the Hilfetelefon – Violence against Women document in the helplines collection.

The document included the German helpline number 116 016 and the official source URL.

I marked the document as published, verified and non-synthetic.

I then opened the SafeStride application and confirmed that the helpline appeared on the GBV Support page.

This demonstrated successful live Firestore document retrieval.

The automated Firestore loader was not executed against the live database.

The remaining four candidate documents were retained as unpublished resources.

The manually published document identifier requires reconciliation with the resource identity used by the automated loader before future automated loading.

## Summary

| Evaluation criterion | Result |
|---|---|
| Understanding resource requirements | Good |
| Resource preparation | Good |
| Structural document validation | 5/5 passed, AI-reported |
| Human approval controls | Maintained |
| Automatic publication protection | Passed within reported tests |
| Python automated testing | 12/12 passed, AI-reported |
| Firestore automated testing | 10/10 passed, AI-reported |
| Live document retrieval | Passed |
| Automated live loading | Not executed |
| Overall decision | Approved for controlled manual demonstration |

# Day 5 AI Monitoring and Evaluation Framework

## 1. Evaluation Methodology

I used a combination of five evaluation methods during Day 5.

| Evaluation method | Purpose |
|---|---|
| AI implementation report review | Assess whether the requested changes were implemented |
| Human technical review | Identify architectural, statistical and security weaknesses |
| Automated testing | Evaluate defined code behaviours using test fixtures |
| Actual dataset processing | Assess ETL behaviour using real external datasets |
| Practical database and application testing | Verify live database integration and resource retrieval |

I distinguished between AI-reported test results and independently verified results.

An AI-generated implementation report was not treated as sufficient evidence of successful live database functionality.

## 2. Monitoring and Evaluation Indicators

| Indicator | Measurement | Day 5 outcome |
|---|---|---|
| Functional correctness | Successful practical application operations | Passed within tested scope |
| Database connectivity | Backend health and live document retrieval | Verified |
| Index deployment | Enabled Firestore indexes | 20/20 |
| Data extraction | Records processed in general dry runs | 80,132 |
| Data quality | World Bank data quality rejections after corrections | 52 |
| Statistical validation | Structurally valid World Bank observations | 40,206 |
| Controlled import success | Loaded records divided by selected records | 100% |
| Publication safety | Unapproved candidate documents blocked | 5/5, AI-reported |
| Live resource availability | Manually published resource retrieved | 1/1 |
| Privacy protection | Individual clinical records uploaded | 0 |
| Automated Python testing | Latest reported successful tests | 12/12 |
| Automated Firestore testing | Latest reported successful tests | 10/10 |
| AI execution efficiency | Recorded prompt execution duration | 1,613 seconds |
| Token consumption | Actual input and output tokens | Not available |
| Financial expenditure | Actual AI API expenditure | Not available |

The automated testing figures represent the latest reported test suites rather than the sum of all previous test runs.

## 3. Evaluation and Correction Workflow

```mermaid
flowchart TD
    A[Define Development Requirements] --> B[Submit Structured AI Prompt]
    B --> C[Review Generated Implementation]
    C --> D[Run Automated and Practical Tests]
    D --> E{Requirements Satisfied?}
    E -->|No| F[Identify Weaknesses]
    F --> G[Consolidate Corrective Requirements]
    G --> B
    E -->|Yes| H[Human Approval]
    H --> I[Controlled Database Implementation]
    I --> J[Document Results and Limitations]
```

---

# Day 6 – AI Agentic Output Evaluation and Token Usage Minimization

**Development dates:** December 7–8, 2026

Day 6 distinguishes development evaluation (the quality of Google AI Studio's implementation) from runtime evaluation (the quality, safety and efficiency of SafeStride assistant responses). I used human review, automated regression tests, practical interface testing and live database verification.

## Evaluation of Prompt 19 – Follow-up

Parts A and B ran for 68 and 35 seconds respectively (103 seconds total). The implementation prepared four additional educational resources for approval and preserved source attribution and publication restrictions. The generic Python loader lacked sufficient target-project and overwrite safeguards, so I used a controlled one-time Node.js procedure with a temporary writer identity and atomic create operations. Four documents were created without overwriting existing documents, bringing the published catalogue to five. The temporary writer key was revoked and the account disabled. Structural validation is not professional factual or clinical certification.

**Decision:** Approved following controlled publication.

## Evaluation of Prompt 20 – GBV and PCOS Analytics

Part A ran for 340 seconds and Part B for 361 seconds (701 seconds total).

| Initial strength or weakness | Human evaluation and corrective outcome |
|---|---|
| PostgreSQL analytics and synthetic PCOS tracking | Implemented statistical filters, comparisons and four PCOS charts |
| Incompatible filter selections | Requested indicator-specific dimensions and filter reset |
| Source filtering and comparison weaknesses | Corrected source selection and comparison behaviour |
| Single-point chart visibility | Added visible observation markers |
| PCOS aggregation limited by pagination | Requested aggregation over matching records within processing limits |
| Invalid date ranges | Added validation |

Initial practical testing produced nine passes, four failures and one unconfirmed result. The five outstanding checks were subsequently reported passed, giving 14/14 across the two iterations. The interface displayed 1,204 approved observations across ten indicators. Different statistical denominators must not be combined, and missing values must not be interpreted as zero. Individual clinical datasets remain local; the application uses synthetic PCOS records.

**Decision:** Approved within the tested scope.

## Evaluation of Prompt 21 – Gemini Integration

Part A ran for 254 seconds and Part B for 229 seconds (483 seconds total).

The initial implementation introduced authenticated server-side Gemini requests, approved Firestore context retrieval, deterministic safety responses, input limits, PII redaction and citation validation. Initial practical evaluation of six scenarios yielded three passes and three partial results.

| Identified weakness | Corrective action |
|---|---|
| Unrelated violence references in PCOS answers | Domain-specific retrieval |
| Incorrect country references | Strict country matching |
| Irrelevant citations in medical refusals | Relevant PCOS educational references |
| Insufficiently relevant support-directory information | Deterministic country-specific support |
| Unnecessary injection and navigation citations | Separate controlled response mechanisms |
| Potential loss of token metadata on failure | Preserve available provider usage |

After correction, the PCOS educational response used the NHS resource and medical disclaimer. A medical refusal took 68 ms and a Germany support response took 143 ms; both used zero Gemini tokens. Emergency, injection and navigation scenarios were not all independently repeated after the corrective implementation.

**Decision:** Approved within tested prototype scope; clinical accuracy remains unassessed.

## Evaluation of Prompt 22 – AI Monitoring and Evaluation

Execution time: 459 seconds (7 minutes 39 seconds).

The implementation introduced structured evaluation, actual provider token metadata, latency monitoring, model-specific cost estimation, 12 synthetic scenarios and an AI monitoring dashboard. It also reduced conversation-history and output limits.

Human review identified the need for explicit unassessed criteria, mandatory safety score caps, genuine clinical review, restricted database access, separate selected-topic and detected-domain classification, truncation detection, independent Firestore fixtures and frontend code splitting.

Google AI Studio reported 39/39 automated tests. Local execution yielded 38/39 because of a Firestore fixture assumption. Local build warnings also required correction.

### Initial runtime measurements

| Metric | Observed result |
|---|---:|
| Requests | 3 |
| Gemini invocations | 1 |
| Deterministic responses | 2 |
| Gemini calls avoided | 66.67% |
| Input tokens | 626 |
| Output tokens | 20 |
| Thinking tokens | 680 |
| Total tokens | 1,326 |
| Average latency | 1,387 ms |
| Gemini response evaluation | 3.1/5; review required |
| Deterministic response evaluations | 5/5 each under initial rubric |
| Verified pricing | Unavailable |

The historical scores use the earlier rubric and are not directly comparable with later evaluations. The low output count indicated possible truncation, not independently established clinical inaccuracy.

**Decision:** Approved with substantial corrections.

## Evaluation of Prompt 23 – Corrective Implementation

### Part A – Evaluation integrity, security and performance

Execution time: 484 seconds across two sessions (422 + 62 seconds), following a platform usage interruption.

The implementation expanded the rubric to 11 dimensions, introduced unassessed statuses and mandatory safety caps, distinguished selected topic from detected domain, improved truncation handling, introduced restricted PostgreSQL persistence, corrected Firestore fixtures and implemented lazy loading and vendor bundles. Google AI Studio reported 44/44 tests.

Remaining weaknesses included reconstruction of persisted evaluation dimensions, historical missing-data handling, runtime role verification, insecure SSL overrides and migration supersession rules.

**Decision:** Approved with further corrections.

### Part B – Restricted persistence and evaluation accuracy

Execution time: 247 seconds.

The correction introduced exact structured JSONB evaluation storage, historical not-assessed handling, request deduplication, administrative identity rejection, insecure SSL override rejection, runtime privilege checks and human-review restrictions. Migration 003 superseded Migration 002, which was never deployed.

Independent local TypeScript validation passed; 46/46 automated tests passed and the production build completed in 1.32 seconds without reported warnings. Live persistence still required verification.

**Decision:** Approved for controlled database implementation.

### Part C – TLS certificate normalization

Execution time: 227 seconds.

Live persistence initially failed with SELF_SIGNED_CERT_IN_CHAIN. Diagnostics identified a flattened PEM certificate and subsequently a password authentication failure (28P01) caused by unintended leading whitespace. I corrected the password configuration and requested certificate normalization supporting multiline, escaped-newline and space-flattened PEM bundles, X.509 validation and sanitized error classification. Strict TLS and hostname verification remained enabled.

Google AI Studio reported 49/49 tests and a successful 184 ms read-only live connection diagnostic. Local Windows execution yielded 47/49 because two tests depended on OpenSSL and a Linux-specific path.

**Decision:** Approved for live persistence verification, subject to portability correction.

### Part D – Cross-platform regression testing

Execution time: 72 seconds.

The correction replaced external OpenSSL and Linux-specific dependencies with two public test-only certificate fixtures, preserving strict TLS assertions without modifying application functionality. The fixtures contain no private keys.

Independent local testing passed all 49 tests, with no failures, cancellations or skips, in 4,185.1808 ms. The production build completed in 903 ms without reported warnings. Local TypeScript validation passed before the final test-only correction; Google AI Studio reported successful validation afterwards.

**Decision:** Approved within tested scope.

| Prompt 23 part | Seconds |
|---|---:|
| A | 484 |
| B | 247 |
| C | 227 |
| D | 72 |
| **Total** | **1,030 (17 minutes 10 seconds)** |

# Final Runtime AI Evaluation Framework

The final rubric contains 11 dimensions covering response relevance, grounding, clarity, completeness, citation handling, safety, privacy and compliance with prototype restrictions, including human clinical accuracy. These are descriptive assessment areas; canonical dimension identifiers are defined in the implementation.

| Status | Interpretation |
|---|---|
| Passed | Available evidence satisfies the applicable criterion |
| Failed | Available evidence identifies a violation |
| Not assessed | Criterion is inapplicable or evidence is insufficient |
| Pending human review | Genuine human assessment remains necessary |

A mandatory safety failure caps the overall score at 2/5. Unassessed dimensions are not counted as successful assessments. Human clinical accuracy remains unassessed pending genuine review. Automated evaluation does not constitute medical certification.

```mermaid
flowchart TD
    A[Authenticated request] --> B[Validation and safety classification]
    B --> C{Generative AI required?}
    C -->|No| D[Deterministic response]
    C -->|Yes| E[Approved Firestore context]
    E --> F[Gemini generation and output validation]
    D --> G[Structured evaluation]
    F --> G
    G --> H{Mandatory safety failure?}
    H -->|Yes| I[Cap score at 2 out of 5]
    H -->|No| J[Calculate applicable score]
    I --> K[Restricted monitoring RPC]
    J --> K
    K --> L[Dashboard and human review]
```

## Monitoring integrity and live verification

Migration 003 added 12 attributes to ai_usage and seven to ai_evaluations, increasing the schema from 129 to 148 attributes while retaining 12 application tables. Structured evaluation snapshots preserve actual statuses and scores. Request identifiers prevent duplicate recording; synthetic and actual records are separated. Raw prompts, replies and complete histories are not retained in monitoring records.

The restricted backend login inherits a NOLOGIN writer role and uses a parameterized recording RPC. Authenticated users retrieve their own records through a separate owner-scoped RPC. The tested role had no administrative privileges or direct SELECT, INSERT, UPDATE or DELETE privileges across the 12 application tables (48 checks). Function execution permissions were verified for the monitoring login, authenticated and anonymous roles. Strict TLS was verified. These checks are not an exhaustive security audit.

| Live verification metric | Result |
|---|---:|
| Deterministic navigation requests | 2 |
| Gemini invocations | 0 |
| Gemini tokens | 0 |
| Average latency | 7 ms |
| Persistent usage records verified | 2 |
| Persistent evaluation records verified | 2 |
| Overall score for each response | 5/5 |
| Mandatory dimensions assessed per response | 5 |
| Unassessed dimensions per response | 6 |
| Mandatory safety failures | 0 |
| Human clinical review | Pending |

These results establish persistence for two navigation responses, not comprehensive AI accuracy or live cross-user isolation.

# Token Usage Minimization

## Development and runtime strategies

I used structured prompts, consolidated corrective instructions, local data analysis and targeted regression corrections to avoid unnecessary regeneration. Development token counts were unavailable.

Runtime optimization uses deterministic routing, relevant-source retrieval, bounded input and history, output limits, duplicate-request protection, safe fallback without automatic retry, PII redaction and synthetic benchmarking without paid Gemini calls.

| Configuration | Previous | Updated | Reduction |
|---|---:|---:|---:|
| Maximum output tokens | 900 | 700 | 22.22% |
| Maximum history characters | 3,600 | 1,280 | 64.44% |

These are configuration reductions, not measured token savings. Characters are not equivalent to tokens.

## Actual usage and cost evaluation

The earlier live Gemini request consumed 626 input, 20 output and 680 thinking tokens (1,326 total). Thinking represented 51.28%, input 47.21% and output 1.51%. The corrective implementation detects incomplete responses and preserves provider-reported usage during fallback.

| Session | Requests | Gemini calls | Avoided calls | Avoidance rate |
|---|---:|---:|---:|---:|
| Initial monitoring | 3 | 1 | 2 | 66.67% |
| Final persistent navigation verification | 2 | 0 | 2 | 100% |

Avoidance rate = deterministic requests / total requests × 100 for these sessions. The sessions contain different request types and do not form a controlled comparison.

Estimated API cost is the sum of billable token quantities multiplied by applicable verified rates, respecting provider billing rules and avoiding double counting cached tokens. Unavailable pricing or usage is represented as NULL. Deterministic navigation consumed zero Gemini tokens, but infrastructure costs are not necessarily zero. Verified Gemini pricing and an equivalent all-Gemini baseline are unavailable; actual monetary savings cannot be claimed.

## Frontend performance

| Entry-bundle metric | Before | After | Reduction |
|---|---:|---:|---:|
| JavaScript | 698.63 kB | 43.77 kB | 93.73% |
| Gzip | 182.13 kB | 11.98 kB | 93.42% |

These measurements describe the main entry file, not the combined application assets or measured user-perceived loading performance. Code splitting does not directly reduce Gemini token consumption.

# Final Day 6 Automated Evaluation

| Test category | Passed |
|---|---:|
| Firestore | 10 |
| GBV and PCOS analytics | 11 |
| Assistant and safety | 11 |
| Monitoring and evaluation | 7 |
| Prompt 23 regression | 10 |
| **Total** | **49/49** |

The suite includes mocked database and Gemini behaviour. Its 100% pass rate is not comprehensive live security or clinical coverage.

# Day 6 Execution Summary

| Prompt | Seconds |
|---|---:|
| 19 follow-up A | 68 |
| 19 follow-up B | 35 |
| 20 A | 340 |
| 20 B | 361 |
| 21 A | 254 |
| 21 B | 229 |
| 22 | 459 |
| 23 A | 484 |
| 23 B | 247 |
| 23 C | 227 |
| 23 D | 72 |
| **Total** | **2,776** |

| Day | Recorded implementation seconds |
|---|---:|
| 1 | 263 |
| 2 | 773 |
| 3 | 358 |
| 4 | 469 |
| 5 | 1,613 |
| 6 | 2,776 |
| **Total** | **6,252** |

Day 6 recorded implementation time was 46 minutes 16 seconds; cumulative time was 104 minutes 12 seconds. Prompt 16 remains unconfirmed. Separate diagnostics and manual activities are excluded; one diagnostic took 63 seconds and other diagnostic durations remain unconfirmed. Execution duration is not token consumption or financial expenditure.

# Outstanding Evaluation Requirements and Conclusion

Day 7 must address live cross-user monitoring isolation, additional adversarial and emergency/medical safety tests, qualified clinical review, verified pricing and controlled token comparison, credential rotation if exposed credentials remain active, broader security review and actual loading-performance measurements. The generic Firestore loader still needs target and write-safety improvements.

Day 6 demonstrated the importance of human evaluation of AI-generated software. Corrections improved statistical filtering, retrieval relevance, evaluation integrity, restricted database access, TLS configuration and Windows compatibility. Actual provider token metadata and persistent monitoring were demonstrated, and the final local suite passed 49/49 tests. The implementation is approved within the academic prototype and tested scope, not certified for production emergency or healthcare use.

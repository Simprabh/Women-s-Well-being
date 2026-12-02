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
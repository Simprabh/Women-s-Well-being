# SafeStride – Database Design
**Development Stage:** Day 2 – Relational Database Design  
**Database:** PostgreSQL through Supabase  
**Status:** Design completed and reviewed; implementation and testing pending.
## 1. Introduction
The SafeStride database is designed to support women's safety, health awareness, emergency assistance, educational resources and AI-assisted information. The database structure was developed using Google AI Studio and refined through human review to improve data integrity, security, privacy and database performance.
The final relational database design consists of 12 application tables. Supabase Authentication manages user authentication separately from these tables.
## 2. Database Architecture
SafeStride adopts a polyglot persistence architecture, which involves using different database technologies according to the type of information being stored.
| Technology | Purpose |
|---|---|
| PostgreSQL | Stores structured relational data, user profiles, emergency contacts, SOS records, PCOS logs, GBV statistics and AI monitoring records. |
| Firebase Firestore | Planned storage for public educational resources, awareness materials and GBV helplines. |
| Supabase Authentication | Manages user registration, login, credentials and authentication sessions. |
PostgreSQL was selected as the primary database because it supports relationships, transactions, data integrity constraints, SQL queries and Row-Level Security.
## 3. Database Entities
The final database design contains the following 12 application tables.
| Table | Purpose |
|---|---|
| user_profiles | Stores basic user information and application preferences. |
| emergency_contacts | Stores trusted emergency contacts and their notification priorities. |
| sos_events | Records demonstration emergency events and their status. |
| sos_notifications | Records simulated notifications associated with SOS events and emergency contacts. |
| pcos_logs | Stores structured PCOS symptom measurements for prototype testing. |
| verified_sources | Maintains information about reference sources and their verification status. |
| gbv_indicators | Defines statistical indicators and their measurement units. |
| etl_logs | Records data extraction, transformation and loading activities. |
| gbv_statistics | Stores structured statistical observations related to gender-based violence. |
| ai_model_pricing | Maintains historical AI model pricing information. |
| ai_usage | Records AI token consumption, response times, estimated costs and request status. |
| ai_evaluations | Stores assessments of AI-generated responses. |
## 4. Primary and Foreign Keys
Every application table uses a UUID as its primary key. Primary keys uniquely identify individual records and prevent duplicate record identifiers.
Foreign keys establish relationships between tables and ensure that related records reference valid parent records.
The user_profiles primary key also acts as a foreign key referencing the Supabase-managed auth.users table. This connects the application profile to the corresponding authentication account without storing passwords in the application database.
Composite foreign keys are used in sos_notifications to ensure that emergency contacts and SOS events belong to the same user. A composite foreign key is also used in ai_usage to maintain consistency between the AI model identifier and its associated pricing record.
## 5. Database Relationships
| Parent Entity | Related Entity | Relationship |
|---|---|---|
| auth.users | user_profiles | One-to-zero-or-one |
| user_profiles | emergency_contacts | One-to-many |
| user_profiles | sos_events | One-to-many |
| user_profiles | pcos_logs | One-to-many |
| user_profiles | ai_usage | One-to-many, optional user reference |
| sos_events | sos_notifications | One-to-many |
| emergency_contacts | sos_notifications | One-to-many |
| verified_sources | gbv_statistics | One-to-many |
| gbv_indicators | gbv_statistics | One-to-many |
| etl_logs | gbv_statistics | One-to-many |
| ai_model_pricing | ai_usage | One-to-many, optional pricing reference |
| ai_usage | ai_evaluations | One-to-many |
The many-to-many relationship between SOS events and emergency contacts is resolved through the sos_notifications associative table.
## 6. Entity Relationship Diagram
The Entity Relationship Diagram illustrates the database tables, attributes, primary keys, foreign keys and relationship cardinalities.
The diagram is organized into three main areas:
- User safety and health.
- GBV statistics and ETL monitoring.
- AI usage, pricing and evaluation.
The external Supabase authentication entity is represented separately from the 12 application tables.
The editable ERD is maintained in Draw.io format.
## 7. Data Integrity
Several database mechanisms are used to maintain accurate and consistent information.
| Mechanism | SafeStride Application |
|---|---|
| PRIMARY KEY | Uniquely identifies each record. |
| FOREIGN KEY | Prevents records from referencing nonexistent parent records. |
| NOT NULL | Ensures mandatory information is provided. |
| UNIQUE | Prevents duplicate contact priorities, daily PCOS logs and statistical observations. |
| CHECK | Restricts invalid health measurements, statistical values and other database inputs. |
| DEFAULT | Automatically provides appropriate initial values. |
| Database triggers | Maintain timestamps, protect ownership and validate database operations. |
| Transactions | Prevent incomplete database installation and support safe data modification. |
| Exclusion constraints | Prevent overlapping AI model pricing periods. |
Missing measurements are stored as NULL rather than being automatically converted to zero. This distinction improves the accuracy of health and AI usage analysis.
## 8. Database Normalization
The database was designed using the principles of First Normal Form, Second Normal Form and Third Normal Form.
Separate tables were introduced for GBV indicators and AI model pricing to reduce repeated information and improve consistency.
Controlled denormalization is retained in sos_notifications and ai_usage to support ownership enforcement, pricing consistency and efficient monitoring. These design decisions are explained in the separate database normalization document.
## 9. Database Security and Privacy
Row-Level Security policies have been prepared for all 12 application tables. These policies are designed to ensure that authenticated users can access only their own private records.
Public access is restricted to approved reference information and verified, non-synthetic GBV statistics. Operational tables containing AI usage, pricing, evaluations and ETL records are restricted to privileged backend access.
The database design also incorporates the following privacy measures:
- Passwords are managed separately through Supabase Authentication.
- Precise GPS coordinates are not stored.
- Sensitive AI conversation transcripts are not retained.
- Survivor safety plans are not stored by default.
- Fictional prototype data is separated from actual data.
- System-managed synthetic-data classifications are protected from ordinary user modification.
- SOS functionality remains restricted to demonstration mode.
Removing a user identifier from AI usage records reduces direct identification risks but does not guarantee complete anonymity.
## 10. AI Monitoring and Cost Management
The database supports AI performance monitoring through the ai_usage, ai_model_pricing and ai_evaluations tables.
The ai_usage table records prompt tokens, cached prompt tokens, completion tokens, thinking tokens, response times, reconciliation status and estimated API costs.
Historical pricing records allow estimated costs to be calculated using the pricing applicable when a request was made. Cached prompt tokens are treated as part of the total prompt tokens to prevent double counting.
The ai_evaluations table supports assessment of accuracy, completeness, relevance, safety, clarity and citation grounding.
These records will support the evaluation of AI agentic outputs and token expenditure during later development stages.
## 11. ETL and Data Lineage
The etl_logs table records the progress and outcome of data processing activities.
Each GBV statistical observation references an indicator, a source and an ETL record. These relationships support data lineage by identifying where information originated, what it measures and which processing activity was associated with its storage.
ETL monitoring includes extracted, valid, rejected and loaded record counts, processing duration and execution status.
## 12. Database Implementation Files
| File | Purpose |
|---|---|
| schema.sql | Defines tables, relationships, constraints, indexes and triggers. |
| security_policies.sql | Defines database permissions and Row-Level Security policies. |
| seed_data.sql | Provides 30 fictional prototype records across the 12 tables. |
| showcase_queries.sql | Demonstrates nine practical SQL query scenarios. |
| DATABASE_TESTING.md | Contains 17 planned database integrity and security test cases. |
## 13. Current Status and Limitations
The relational database design and SQL scripts have been prepared and reviewed. However, the scripts have not yet been executed, and no live PostgreSQL or Firebase Firestore database has been connected.
The synthetic-data classifications cannot independently determine whether submitted information is genuinely fictional. Therefore, prototype testing must use approved fictional accounts and records.
Database constraints, security policies, historical pricing protection, cost calculations and repeatable seed execution require practical verification during Day 3.
All database test results remain pending. The database is not yet approved for production deployment.
# Day 4 – Database Design Enhancements

**Date:** December 2, 2026

## 1. Overview

During Day 4, the existing relational database design was extended to support persistent emergency contact management and atomic Demonstration Mode SOS transactions.

The original database structure was preserved.

| Database Component | Before Day 4 | After Day 4 |
|---|---:|---:|
| Application tables | 12 | 12 |
| Database attributes | 129 | 129 |
| Database relationships | 12 | 12 |
| Tables with Row-Level Security | 12 | 12 |
| Security policies | 26 | 26 |

## 2. Database Migration

The following SQL migration was introduced:

`database/migrations/001_day4_atomic_sos_and_guards.sql`

The migration was manually reviewed, approved and successfully executed in Supabase on December 2, 2026.

| Database Component | Type | Purpose |
|---|---|---|
| fn_trigger_demo_sos | PostgreSQL function | Creates SOS events and simulated notifications within one transaction. |
| fn_enforce_sos_status_transition | Trigger function | Enforces valid SOS lifecycle transitions and timestamp protection. |
| uq_sos_events_one_active_per_user | Unique partial index | Prevents multiple active SOS events for the same user. |
| trg_sos_events_status_transition | Database trigger | Executes lifecycle integrity checks before SOS records are updated. |

The new unique partial index replaced the previous non-unique active SOS index.

## 3. Emergency Contact Management

The existing emergency_contacts table supports the four fundamental CRUD operations.

| Operation | SQL Operation | Application Functionality |
|---|---|---|
| Create | INSERT | Add an emergency contact |
| Read | SELECT | Retrieve existing emergency contacts |
| Update | UPDATE | Modify contact information or active status |
| Delete | DELETE | Remove an emergency contact |

Each authenticated user can manage a maximum of five emergency contacts through unique priority positions ranging from 1 to 5.

The existing foreign key relationship between user_profiles and emergency_contacts ensures that every emergency contact belongs to an existing user profile.

## 4. Atomic SOS Transaction Design

The fn_trigger_demo_sos function implements atomic SOS creation using PostgreSQL.

The function performs the following operations:

1. Retrieves the authenticated user identity.
2. Validates the demonstration area label.
3. Acquires a transaction-level advisory lock.
4. Checks whether the user already has an active SOS event.
5. Creates a new demonstration SOS event.
6. Retrieves active emergency contacts belonging to the authenticated user.
7. Creates simulated notification records for those contacts.
8. Returns the SOS event identifier, timestamp and number of notifications created.

If any operation fails, the transaction is rolled back and incomplete SOS records are not retained.

The application backend uses this function through a Remote Procedure Call (RPC).

The function operates using SECURITY INVOKER, meaning that it executes using the permissions of the authenticated database role.

## 5. SOS Lifecycle Design

The SOS lifecycle consists of three possible statuses.

| Status | Description |
|---|---|
| active | An SOS event has been initiated and remains open. |
| resolved | An active SOS event has been marked as resolved. |
| cancelled | An active SOS event has been cancelled. |

The following lifecycle transitions are permitted:

| Initial Status | New Status | Permitted |
|---|---|---|
| active | resolved | Yes |
| active | cancelled | Yes |
| resolved | active | No |
| cancelled | active | No |
| resolved | cancelled | No |
| cancelled | resolved | No |

Resolved and cancelled events are terminal states.

The lifecycle trigger prevents completed SOS events from being reactivated and protects their historical timestamps.

## 6. Database Integrity Enhancements

| Integrity Control | Implementation |
|---|---|
| Entity integrity | Existing primary keys uniquely identify database records. |
| Referential integrity | Existing foreign keys and composite foreign keys maintain valid relationships. |
| Domain integrity | Existing constraints restrict permitted attribute values. |
| Uniqueness | The unique partial index prevents multiple active SOS events per user. |
| Lifecycle integrity | The database trigger prevents invalid status transitions. |
| Temporal integrity | The trigger protects original and completed SOS timestamps. |
| Transaction integrity | Atomic SOS creation prevents incomplete event and notification records. |
| Ownership integrity | Existing Row-Level Security and composite foreign keys restrict access and relationships. |

## 7. Cascading Deletion

The existing relationship between emergency_contacts and sos_notifications uses ON DELETE CASCADE.

During Day 4 testing, I deleted a temporary fictional emergency contact and verified that its associated simulated notification was automatically removed.

The related SOS event remained stored in PostgreSQL.

| Nadia's Records | Before Deletion | After Deletion |
|---|---:|---:|
| Emergency contacts | 3 | 2 |
| SOS events | 3 | 3 |
| SOS notifications | 7 | 6 |

This design maintains referential integrity by preventing notification records from referencing deleted emergency contacts.

However, it also means that deleting an emergency contact removes their associated historical notification records. This is a documented design trade-off.

## 8. ACID Properties

The Day 4 implementation demonstrates the application of ACID principles in relational database management.

| Property | Implementation in SafeStride |
|---|---|
| Atomicity | SOS events and simulated notifications are created within one transaction. |
| Consistency | Database constraints, foreign keys, indexes and triggers maintain valid records. |
| Isolation | Transaction-level advisory locks and unique indexes support concurrent operation control. |
| Durability | Committed database records remain available for subsequent retrieval. |

Atomicity was practically verified by simulating a notification insertion failure.

| Database Component | Before Failure | After Rollback |
|---|---:|---:|
| SOS events | 4 | 4 |
| SOS notifications | 7 | 7 |

The failed transaction did not retain an incomplete SOS event.

The original database INSERT permission was also successfully restored.

Sequential duplicate prevention and persistent record retrieval were tested. Simultaneous concurrency and database crash-recovery testing remain outstanding.

## 9. Database Security Considerations

The existing Row-Level Security architecture was preserved during Day 4.

The implemented security controls include:

- Authentication requirements for emergency contact and SOS operations.
- User-specific database access.
- Server-side input validation.
- Database-level ownership restrictions.
- Anonymous RPC execution restrictions.
- Demonstration Mode enforcement.
- Protection against invalid SOS lifecycle transitions.
- Protection of historical SOS timestamps.

Application-level user isolation and database-level RLS read isolation were successfully tested using two fictional user accounts.

However, direct PostgREST permissions still permit authenticated users to perform certain operations on their own SOS records outside the atomic RPC function.

Further permission restrictions and comprehensive security testing are scheduled for Day 7.

## 10. Database Normalization and ERD

The Day 4 migration did not introduce additional database tables, attributes or relationships.

Therefore, the existing Entity Relationship Diagram, data dictionary and database normalization assessment remain applicable.

The database continues to consist of 12 application tables, 129 attributes and 12 relationships.

The controlled denormalization previously documented in sos_notifications and ai_usage remains unchanged.

## 11. Conclusion

The Day 4 database enhancements strengthened the existing relational database design through atomic transactions, unique partial indexing, lifecycle triggers and timestamp protection.

Practical testing demonstrated emergency contact CRUD operations, persistent database storage, cascading deletion, Row-Level Security read isolation and atomic transaction rollback.

The existing relational database architecture was preserved without introducing unnecessary tables or attributes.

The database design is approved for continued academic development within Demonstration Mode. Comprehensive security and concurrency testing remain necessary before any production deployment.
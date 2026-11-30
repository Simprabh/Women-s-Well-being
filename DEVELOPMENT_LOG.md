# SafeStride – Development Log
## Project Information
- Project: Women's Safety and Well-being
- Application: SafeStride
- Primary Development Tool: Google AI Studio
# Day 1 – System Planning and Frontend Development
## 1. Objectives
The main objective of my Day 1 was to establish the foundation of SafeStride by defining its purpose, designing the initial system architecture and developing the frontend interface.
The focus was on creating a functional application structure before implementing databases, authentication and external services.
## 2. Activities Completed
### 2.1 Project Planning
- I was able to define the purpose and objectives of SafeStride.
- I identified the main application features.
- I developed an eight-day implementation roadmap.
- I selected the proposed database technologies.
- I established the initial system architecture.
- I identified privacy and security requirements.
### 2.2 Technology Selection
The following technologies were selected:
- React for frontend development.
- TypeScript for type-safe programming.
- Tailwind CSS for interface design.
- Node.js and Express for backend development.
- PostgreSQL through Supabase for relational data.
- Firebase Firestore for public educational content.
- Gemini API for the AI assistant.
- Python and Pandas for the proposed ETL workflow.
- GitHub for version control.
Database and external service integrations were scheduled for later development stages.
### 2.3 Frontend Development
I used Google AI Studio to generate the initial application structure and frontend components.
The following interfaces were developed:
- Landing page
- Registration page
- Login page
- User dashboard
- Emergency SOS page
- Self-defence page
- Education and awareness page
- PCOS health page
- GBV support page
- AI assistant page
- Profile settings page
- Legal information modal
Additional components included navigation menus, a footer, notice banners and a quick-exit button.
### 2.4 AI-Assisted Development
I used Google AI Studio to generate code based on structured prompts.
I reviewed the generated outputs to identify missing requirements, design inconsistencies and potential security concerns.
From here, I issued the AI with corrective prompts to improve the application structure and ensure that development remained within the Day 1 objectives.
I personally assessed the generated outputs rather than accepting all AI-generated code without inspection.
## 3. Testing and Evaluation
### 3.1 Interface Testing
The landing page, dashboard and main application interfaces were visually reviewed.
The initial interface structure and navigation were considered suitable for further development.
### 3.2 Login Validation
The login interface was tested using different inputs.
| Test | Observed Result | Status |
|---|---|---|
| Empty email field | Validation message displayed | Passed |
| Invalid email format | Validation message displayed | Passed |
| Valid email format | Authentication not connected | Expected limitation |
| Live account authentication | Not implemented | Pending |
Live registration and authentication testing will be completed after Supabase integration.
### 3.3 Technical Testing
Google AI Studio reported successful application build and TypeScript compilation checks.
It also reported successful responses from the application and health-check endpoint.
These results were reported by the development tool and were not independently reproduced during Day 1.
## 4. Challenges Encountered
### Challenge 1: Authentication Not Connected
The login interface could not authenticate real users because Supabase had not yet been connected.
**Resolution:** Authentication integration was deferred to Day 3, as planned.
### Challenge 2: Browser Console Errors
Browser console warnings and errors were observed during application testing, including WebSocket-related issues.
**Resolution:** The application was refreshed, after which the visible errors disappeared.
I therefore have no permanent resolution until I move further along the development.
### Challenge 3: GitHub Repository Integration
Direct export from Google AI Studio to the shared GitHub repository was not completed successfully. I shared this with the professor.
**Resolution:** The application files were exported manually, transferred into the cloned repository and uploaded through Git commands in Visual Studio Code.
### Challenge 4: GitHub Authentication
GitHub requested browser authentication during the initial push.
**Resolution:** Authentication was completed and the application was successfully pushed to the Timothy branch.
### Challenge 5: README Synchronization
The local README differed from the version available on GitHub.
**Resolution:** I retrieved the updated file using the prompts learned in the previous unit (git pull origin Timothy)
The synchronization was completed without reported merge conflicts.
## 5. GitHub Version Control
I uploaded the application files to my branch inside the shared repository.
Repository:
https://github.com/Simprabh/Women-s-Well-being
Branch: https://github.com/Simprabh/Women-s-Well-being/tree/Timothy
## 6. Database and Architecture Planning
Following academic feedback, additional attention was given to the database requirements of SafeStride.
The proposed database design includes:
- Relational database schema.
- Primary and foreign keys.
- Entity relationships.
- Database normalization.
- SQL queries.
- NoSQL collections and documents.
- Input and output data.
- ETL workflows.
- Application data pipelines.
PostgreSQL was selected as the primary relational database, while Firebase Firestore was proposed as a complementary NoSQL database.
The detailed database schema and entity relationship diagram will be developed during Day 2.
## 7. AI Token Usage
Google AI Studio was used to generate and modify the application code.
However, exact input tokens, output tokens and financial costs were not recorded during Day 1.
Therefore, no numerical claims regarding token consumption or cost savings can be made.
Future development will investigate:
- Concise prompt engineering.
- Reduction of repeated instructions.
- Limiting unnecessary context.
- Monitoring input and output tokens.
- Evaluating AI response quality against token expenditure.
## 8. Privacy and Security
The following security requirements were identified:
- Secure authentication.
- Protection of personal health information.
- User consent for location sharing.
- Secure storage of API credentials.
- Database access restrictions.
- Data minimization.
- Use of fictional data during development.
The environment configuration example and Git ignore rules were reviewed.
However, a comprehensive source code security audit has not yet been completed.
The SOS feature remains a demonstration interface and does not currently contact emergency services or send live notifications.
## 9. Learning Outcomes
Day 1 provided practical experience in:
- Application architecture.
- AI-assisted software development.
- Prompt engineering.
- AI output evaluation.
- Frontend testing.
- GitHub version control.
- Relational and non-relational database planning.
- Data privacy and security planning.
- Technical documentation.
## 10. Day 1 Development Status
| Task | Status |
|---|---|
| Project planning | Completed |
| Frontend architecture | Completed |
| Main application interfaces | Completed |
| Basic interface testing | Completed |
| Email validation testing | Completed |
| AI output review | Completed |
| GitHub integration | Completed |
| README update | Prepared |
| Day 1 documentation | In progress |
| PostgreSQL integration | Pending |
| Firestore integration | Pending |
| Database schema | Pending |
| Live authentication | Pending |
| ETL implementation | Pending |
| Gemini API integration | Pending |
| Comprehensive security testing | Pending |
## 11. Next Steps – Day 2
Day 2 will focus on relational database design.
The planned activities include:
- Identifying database entities.
- Defining table attributes.
- Selecting appropriate data types.
- Establishing primary keys.
- Establishing foreign keys.
- Defining database relationships.
- Developing an Entity Relationship Diagram.
- Applying database normalization.
- Creating a data dictionary.
- Writing PostgreSQL table creation scripts.
- Preparing fictional sample data.

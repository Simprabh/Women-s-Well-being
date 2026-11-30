# SafeStride – Specifications and Prompt History
## Project Information
- **Project:** Women's Safety and Well-being
- **Application:** SafeStride
- **Development Platform:** Google AI Studio
## Prompt 1
Act as a senior full-stack developer and database architect. Help me develop a university project for IT505 – Fundamentals of Database Technologies. The project is called SafeStride, a digital platform for women's safety and wellbeing.
The application must include:
1. Email registration and login.
2. Emergency SOS and emergency contacts.
3. Self-defence education.
4. Women's education and awareness.
5. Women's health, including PCOS.
6. Support for victims of gender-based violence.
7. A Gemini-powered AI assistant.
We will develop this project over eight days.
Use React for the frontend, Node.js for the backend, PostgreSQL through Supabase as the relational database, and Firebase Firestore as the NoSQL database.
Before implementing, explain the proposed architecture, technologies, data requirements and folder structure. Do not build all the functionality yet. Work incrementally and preserve existing features throughout development.
## Prompt 2
There were 2 in 1 
### Part 1
Thank you for the proposed architecture. I approve the general approach, but please make the following corrections before implementation.
1.	Change the application name from HerSafe to Safestride throughout the project.
2.	Retain all seven proposed application modules.
3.	Retain PostgreSQL through Supabase as the primary relational database and Firebase Firestore as the NoSQL document database.
4.	Add database tables for AI evaluation results, token consumption, response times and estimated API costs.
5.	Include an ETL pipeline for importing, cleaning, validating and storing relevant public CSV and JSON datasets.
6.	Include a dedicated SQL queries file demonstrating CRUD operations, JOINs, aggregate functions, subqueries, views, indexes and transactions.
7.	Explain how Supabase authentication will securely authorize access to Firestore. Do not assume that Supabase authentication automatically works with Firebase security rules.
8.	Protect sensitive user information. Do not store AI conversations, precise locations or survivor safety plans by default. Use fictional health records for prototype testing.
9.	Verify the availability of the proposed Gemini model identifier before implementation.
10.	Emergency SOS must operate in clearly labelled demonstration mode unless real emergency notification services have been properly integrated and verified.
11.	Include verified source references for health information and support resources.
12.	Maintain the following eight-day development schedule:
•	Day 1: Project architecture and frontend design.
•	Day 2: Relational database design, ER diagram, normalization and SQL queries.
•	Day 3: Database connection, email registration, login and CRUD operations.
•	Day 4: Emergency SOS and emergency contacts.
•	Day 5: Firestore, ETL, self-defence, education, women's health and GBV support.
•	Day 6: Gemini AI assistant and database retrieval.
•	Day 7: AI output evaluation, token minimization, performance and security testing.
•	Day 8: Final integration, GitHub documentation and presentation preparation.
Update the proposed architecture and development plan accordingly.
Do not start implementing the application yet. Wait for my approval before proceeding.
### Part 2
I approve the revised Safestride architecture and eight-day development plan.
Proceed with Day 1 only: Project Architecture and Frontend Design.
For Firestore, adopt Option B, keeping public educational resources in Firestore and private user information in PostgreSQL.
Develop a professional, modern, responsive and user-friendly website for Safestride, a women's safety and wellbeing platform.
Use React, TypeScript, Tailwind CSS and the proposed Node.js backend structure.
The website should include:
1.	A professional landing page introducing Safestride, its purpose and societal value.
2.	An email registration page with full name, email, password and password confirmation.
3.	A login page with email, password and a forgot-password option.
4.	A user dashboard with clear navigation.
5.	An Emergency SOS page with a prominent red SOS button and emergency contacts section.
6.	A self-defence education page.
7.	A women's education and awareness page.
8.	A women's health page, including PCOS education and a synthetic symptom tracker interface.
9.	A gender-based violence support page.
10.	A Gemini AI assistant chat interface.
11.	A user profile and settings page.
12.	A quick-exit safety button, with a clear explanation that it does not erase browser history.
Design requirements:
•	Use a professional colour scheme consisting of soft lavender, white and dark navy.
•	Reserve red for emergency actions.
•	Create a clean and consistent Safestride visual identity.
•	Use modern icons, readable typography, rounded cards and appropriate spacing.
•	Ensure the website works on both mobile phones and desktop computers.
•	Include accessible navigation and clearly labelled buttons.
•	Avoid overcrowding the dashboard.
•	Include a footer with privacy, terms, about us and contact information.
Technical requirements:
•	Create reusable React components.
•	Organize files according to the approved folder structure.
•	Ensure navigation between all pages works.
•	Use clearly labelled fictional placeholder data where necessary.
•	Do not simulate successful authentication or database connections.
•	Clearly label the SOS feature as demonstration mode.
•	Do not implement PostgreSQL or Firestore connections yet.
•	Do not implement Gemini API functionality yet.
•	Preserve the approved architecture for subsequent development days.
At the end, provide a concise summary of the files created, features implemented, tests performed and remaining limitations.
Implement the Day 1 frontend now and display the website in the preview.


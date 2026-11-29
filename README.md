# HerShield AI – Women's Safety and Well-being Platform

## 1. Project Overview

HerShield AI is a web-based women's safety, awareness, and well-being platform developed as part of an MSc Data Science project.

The purpose of the application is to provide women with a central platform for safety information, trusted contact management, educational resources, and AI-assisted safety guidance.

The application combines a React frontend with Firebase Authentication and Cloud Firestore to provide user registration, login, and secure storage of individual user profiles and trusted contacts.

## 2. Project Objectives

- Develop a user-friendly women's safety platform.
- Provide AI-assisted safety guidance.
- Allow users to manage trusted emergency contacts.
- Demonstrate an SOS interaction safely.
- Provide educational and awareness resources.
- Introduce secure user authentication and data storage.
- Apply access-control rules to protect users' information.

## 3. Application Modules

The application is organised into nine main modules:

| Module | Description |
|---|---|
| Home Page | Introduction to HerShield AI and its purpose. |
| Dashboard | Central area for accessing application features. |
| AI Safety Assistant | Interface for AI-assisted safety guidance. |
| Trusted Contacts Network | Add, edit, delete, and manage trusted contacts. |
| SOS Demonstration | Simulated emergency interaction with confirmation. |
| Safety Resources | Safety information and useful resources. |
| Education & Awareness | Educational content and awareness information. |
| Women's Health Hub | Women's health and well-being information. |
| Registration & Login | User registration and authentication using Firebase. |

## 4. Technology Stack

**Frontend**
- React.js
- JavaScript
- Vite
- HTML and CSS
- React Router

**Backend and Database Services**
- Firebase Authentication
- Cloud Firestore

**Development Tools**
- Visual Studio Code
- Git and GitHub
- npm and Node.js
- Firebase Console
- diagrams.net

## 5. System Architecture

The application follows a frontend and cloud-services architecture.

1. Users interact with the application through the React frontend.
2. React components manage the different application modules.
3. Firebase Authentication handles registration and login.
4. Cloud Firestore stores user profiles and trusted contacts.
5. Firestore Security Rules restrict access to each user's own data.

### Architecture Diagram

**Editable diagram:** [HerShield AI System Architecture](HerShield_AI_System_Architecture_Updated.drawio)

**PNG version:** [View System Architecture](HerShield_AI_System_Architecture_Updated.png)

## 6. Firebase Authentication and Database

Firebase Authentication is used for email and password registration and login.

Cloud Firestore is used to store:

- User profile information.
- Trusted contact information.
- Safety status information.
- Contact creation timestamps.

Each user's data is stored under their individual user ID.

### Firestore Structure

```text
users
 ├── userId_1
 │    ├── name
 │    ├── email
 │    └── contacts
 │         ├── contactId_1
 │         └── contactId_2
 │
 └── userId_2
      ├── name
      ├── email
      └── contacts
           └── contactId_1
```

## 7. Security Implementation

Firestore Security Rules have been implemented to restrict access to personal user data.

Current security measures include:

- Users can access only their own profile.
- Users can read and manage only their own trusted contacts.
- Contact creation requires valid mandatory fields.
- Contact fields are checked for permitted data types and length limits.
- Unexpected contact fields are rejected.
- Contact creation timestamps cannot be changed during updates.
- Unauthenticated and unauthorised access is restricted.

These rules provide application-level access control. They do not replace a complete security audit or professional privacy review.

## 8. Testing and Evaluation

Testing has been conducted using two separate fictional test accounts.

### Functional Testing

- User registration.
- User login.
- User profile creation in Firestore.
- Loading trusted contacts.
- Adding a trusted contact.
- Updating the primary contact.
- Deleting a trusted contact.
- Persistence of contact information after refreshing the application.

### Security Testing

The following cross-user access attempts were tested using Firestore Rules Playground:

| Test | Expected Result | Result |
|---|---|---|
| User 2 reads User 1's contact | Denied | Passed |
| User 2 creates a contact under User 1 | Denied | Passed |
| User 2 updates User 1's contact | Denied | Passed |
| User 2 deletes User 1's contact | Denied | Passed |
| Create contact without a name | Denied | Passed |
| Create contact with an unexpected field | Denied | Passed |
| Create contact with an incorrect data type | Denied | Passed |

Additional frontend testing confirmed that the application prevents submitting a contact form without a name.

The tests demonstrate that the implemented access-control rules reject the tested unauthorised operations. They are not a complete penetration test or independent security audit.

## 9. SOS Safety Demonstration

The SOS feature is implemented as a demonstration.

It includes:
- A visible SOS button.
- A confirmation step.
- Confirm Demo and Cancel options.
- A demonstration success message.

**Important safety limitation:** The SOS feature does not place real emergency calls, send SMS or emails, notify trusted contacts, or share live location.

It must not be used as a replacement for emergency services. In Germany, call 112 in an immediate emergency.

## 10. Privacy and Data Protection

The project uses fictional test accounts and contact information during development.

Real sensitive contact information should not be used until the application has undergone appropriate privacy, security, and data-protection reviews.

The application does not currently claim to provide a fully production-ready emergency response service.

## 11. Project Documentation

The following project documents are available in this repository:

1. [Updated Project Progress Report](HerShield_AI_Project_Progress_Report_Updated.docx)
2. [Editable System Architecture Diagram](HerShield_AI_System_Architecture_Updated.drawio)
3. [System Architecture PNG](HerShield_AI_System_Architecture_Updated.png)

## 12. Running the Project Locally

### Prerequisites

- Node.js
- npm
- Visual Studio Code
- A Firebase project

### Installation

Clone the repository:

```bash
git clone https://github.com/Simprabh/Women-s-Well-being.git
```

Move into the project directory:

```bash
cd Women-s-Well-being/frontend
```

Install dependencies:

```bash
npm install
```

Configure the Firebase web application settings in:

```text
frontend/src/firebase/config.js
```

Do not commit private credentials, service-account keys, or secret API keys.

Start the development server:

```bash
npm run dev
```

Open the local URL displayed in the terminal, usually:

```text
http://localhost:5173
```

## 13. Current Project Status

**Implemented and tested**
- React frontend structure and application navigation.
- Firebase email/password authentication.
- Firestore user profile storage.
- Firestore trusted contact management.
- Primary contact management.
- Owner-based Firestore access rules.
- Two-account data isolation tests.
- Simulated SOS interaction.
- Updated project documentation and architecture diagrams.

**Further development opportunities**
- Complete AI Safety Assistant integration and evaluation.
- Improve form validation and error handling.
- Add password recovery.
- Conduct broader security and privacy testing.
- Improve accessibility and responsive design.
- Deploy the application for wider evaluation.

## 14. Conclusion

HerShield AI demonstrates how modern web technologies and cloud-based services can be combined to develop a women's safety and well-being platform.

The project has implemented user authentication, individual data storage, trusted contact management, and Firestore security rules. Functional and security tests have been conducted using separate fictional user accounts.

The project provides a foundation for further development, evaluation, and improvement of AI-assisted safety applications.

---

**Project:** HerShield AI – Women's Safety and Well-being Platform  
**Repository:** [Women-s-well-being](https://github.com/Simprabh/Women-s-Well-being)  
**Development branch:** `HerShield-AI-Web-App`
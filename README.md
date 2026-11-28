# HerShield AI – Women's Safety and Well-being Platform

## 1. Project Overview

HerShield AI is a web-based women's safety, knowledge and well-being platform developed as part of an MSc Data Science project.

The application aims to provide women with a central place to access safety information, educational resources, trusted contacts and AI-assisted safety guidance.

The platform combines a React-based frontend with Firebase Authentication and Cloud Firestore to support user registration, login and secure storage of user-specific information.

**Important:** The SOS feature is currently a demonstration only. It does not make real emergency calls, send SMS or emails, notify trusted contacts, or share live location.

## 2. Project Objectives

- Develop a user-friendly women's safety and well-being platform.
- Provide AI-assisted safety guidance.
- Allow users to manage trusted emergency contacts.
- Provide educational and awareness resources.
- Offer women's health information.
- Implement user registration and authentication.
- Store user information securely using Firebase.
- Apply user-based database access rules.
- Demonstrate and evaluate the application's functionality.

## 3. Application Modules

The application contains nine main modules:

| Module | Description |
|---|---|
| Home Page | Introduction to HerShield AI and its purpose. |
| Dashboard | Central area for accessing application features. |
| AI Safety Assistant | AI-assisted safety information and guidance. |
| Trusted Contacts Network | Add, edit, delete and manage trusted contacts. |
| SOS Demonstration | Simulated emergency alert and confirmation process. |
| Safety Resources | Safety information and useful resources. |
| Education & Awareness | Educational content and awareness information. |
| Women's Health Hub | Women's health and well-being information. |
| Registration & Login | User account creation and authentication. |

## 4. Technologies Used

### Frontend
- React.js
- Vite
- JavaScript
- HTML
- CSS
- React Router

### Backend and Database Services
- Firebase Authentication
- Cloud Firestore
- Firebase Security Rules

### Development Tools
- Visual Studio Code
- Node.js
- npm
- Git and GitHub

## 5. Firebase Integration

Firebase is used for authentication and database storage.

### Firebase Authentication
- User registration using email and password.
- User login and logout.
- Authentication state management.
- User-specific identification through Firebase UID.

### Cloud Firestore

The database stores user profiles and trusted contacts.

The main database structure is:

```text
users
  |
  |-- user_1_uid
  |     |
  |     |-- name
  |     |-- email
  |     |-- safetyStatus
  |     |
  |     |-- contacts
  |           |-- contact_1
  |           |-- contact_2
  |
  |-- user_2_uid
        |
        |-- name
        |-- email
        |-- safetyStatus
        |
        |-- contacts
              |-- contact_1
```

Each user's trusted contacts are stored in their own subcollection.

### Firestore Security

Firestore Security Rules restrict access to a user's own profile and contacts.

The rules check that:
- A user is authenticated.
- The authenticated user's UID matches the requested user ID.
- Users cannot access another user's protected profile or contacts through these rules.

## 6. Security Testing

The following tests have been completed:

| Test | Result |
|---|---|
| User registration | Successful |
| Firebase login | Successful |
| User profile creation | Successful |
| Add trusted contact | Successful |
| Set primary contact | Successful |
| Contact persistence after refresh | Successful |
| Separate accounts and contact records | Successful |
| User 2 viewing their own contacts | Successful |
| User 2 attempting to read User 1's contact through Rules Playground | Access denied as expected |

**Remaining work:** Cross-user create, update and delete rule simulations have not yet been completed. These tests and a broader security review are still required.

## 7. Installation and Setup

### Requirements

- Node.js
- npm
- Visual Studio Code
- A Firebase account

### Step 1: Clone the repository

```bash
git clone https://github.com/Simprabh/Women-s-Well-being.git
```

### Step 2: Open the project

```bash
cd Women-s-Well-being
```

### Step 3: Switch to the project branch

```bash
git switch HerShield-AI-Web-App
```

### Step 4: Open the frontend folder

```bash
cd frontend
```

### Step 5: Install dependencies

```bash
npm install
```

### Step 6: Configure Firebase

Create or configure the Firebase web application and ensure the frontend Firebase configuration file is available at:

```text
frontend/src/firebase/config.js
```

Use your own Firebase project's web configuration.

Do not place Firebase Admin service-account credentials, private keys or secret API keys in the frontend.

### Step 7: Start the application

```bash
npm run dev
```

Open the local address displayed by Vite, usually:

```text
http://localhost:5173/
```

## 8. Project Structure

```text
HerShield_AI/
|
|-- frontend/
|   |
|   |-- src/
|   |   |
|   |   |-- components/
|   |   |-- context/
|   |   |-- firebase/
|   |   |-- pages/
|   |   |-- services/
|   |   |
|   |   |-- App.jsx
|   |   |-- main.jsx
|   |   |-- index.css
|   |
|   |-- package.json
|   |-- .env.example
|
|-- .gitignore
|-- README.md
```

## 9. Current Development Status

### Completed
- React and Vite frontend setup.
- Main application pages and navigation.
- Dashboard and application modules.
- SOS demonstration interface.
- Firebase project setup.
- Email and password authentication.
- Firestore user profile storage.
- Firestore trusted contacts integration.
- User-specific database structure.
- Initial Firestore security rules.
- Two-user account and data separation testing.
- Initial cross-user read-denial simulation.

### Future Improvements
- Complete cross-user create, update and delete security tests.
- Review and strengthen Firestore validation rules.
- Conduct a broader privacy and security assessment.
- Further develop and test the AI Safety Assistant.
- Improve accessibility and mobile responsiveness.
- Add more educational and safety resources.
- Consider opt-in location features only after appropriate privacy and security reviews.
- Prepare the application for deployment after testing.

## 10. Safety and Privacy Notice

HerShield AI is an educational and demonstration project. It should not be treated as a replacement for official emergency services or professional medical advice.

The SOS feature is simulated and does not contact emergency services or trusted contacts.

Users facing immediate danger should contact their local emergency services. In Germany, the emergency number is **112**.

Only fictional test data should be used during development and testing. Real sensitive contact information should not be entered until appropriate privacy and security reviews have been completed.

## 11. GitHub Repository

**Repository:** https://github.com/Simprabh/Women-s-Well-being

**Development Branch:** `HerShield-AI-Web-App`

## 12. Academic Project

Developed as part of an MSc Data Science programme.

**Project Name:** HerShield AI – Women's Safety and Well-being Platform

**Project Focus:** Web Application Development, AI-Assisted Safety Guidance, Firebase Authentication, Cloud Database Integration and Security Evaluation.

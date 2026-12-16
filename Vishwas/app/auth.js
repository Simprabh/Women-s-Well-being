// Step 4: login with Firebase Authentication (email and password).
// After login it connects the contacts (SOS), course progress (Learn) and SOS history.
import { firebaseConfig } from './firebase-config.js';
import { createContactStore } from './contacts-store.js';
import { createProgressStore, createAlertLog } from './account-store.js';

const SDK = 'https://www.gstatic.com/firebasejs/12.12.0';

const authSection = document.getElementById('auth');
const authTitle = document.getElementById('auth-title');
const authForm = document.getElementById('auth-form');
const emailInput = document.getElementById('auth-email');
const passwordInput = document.getElementById('auth-password');
const authError = document.getElementById('auth-error');
const authSubmit = document.getElementById('auth-submit');
const authSwitch = document.getElementById('auth-switch');
const authNote = document.getElementById('auth-note');
const appArea = document.getElementById('app');
const userEmail = document.getElementById('user-email');
const logoutButton = document.getElementById('logout');
const logoutError = document.getElementById('logout-error');

const NO_INTERNET = 'No internet connection. Check your connection and try again.';
const MESSAGES = {
  'auth/invalid-credential': 'Wrong email or password.',
  'auth/wrong-password': 'Wrong email or password.',
  'auth/user-not-found': 'Wrong email or password.',
  'auth/email-already-in-use': 'This email is already used. Log in instead.',
  'auth/weak-password': 'This password is too weak. Use at least 6 characters.',
  'auth/password-does-not-meet-requirements': 'This password is too weak. Try a longer one with letters, numbers and symbols.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/network-request-failed': NO_INTERNET,
  'auth/too-many-requests': 'Too many attempts. Please wait a few minutes and try again.',
  'auth/operation-not-allowed': 'Email and password login is not turned on in the Firebase console.',
};

let signingUp = false;

function setMode(signUp) {
  signingUp = signUp;
  authTitle.textContent = signUp ? 'Sign up' : 'Log in';
  authSubmit.textContent = signUp ? 'Sign up' : 'Log in';
  authSwitch.textContent = signUp ? 'Have an account? Log in' : 'New here? Sign up';
  passwordInput.autocomplete = signUp ? 'new-password' : 'current-password';
  authError.textContent = '';
}

authSwitch.addEventListener('click', (event) => {
  event.preventDefault();
  setMode(!signingUp);
});

async function start() {
  if (Object.values(firebaseConfig).some((v) => v.startsWith('PASTE_'))) {
    authNote.textContent = 'Login is not set up yet. Paste your Firebase values into app/firebase-config.js. In an emergency, call 112.';
    return;
  }

  let sdk;
  let auth;
  let fs;
  let db;
  try {
    const [appSdk, authSdk, firestoreSdk] = await Promise.all([
      import(`${SDK}/firebase-app.js`),
      import(`${SDK}/firebase-auth.js`),
      import(`${SDK}/firebase-firestore-lite.js`),
    ]);
    sdk = authSdk;
    fs = firestoreSdk;
    const app = appSdk.initializeApp(firebaseConfig);
    auth = sdk.getAuth(app);
    db = fs.getFirestore(app);
  } catch {
    authNote.textContent = 'Login could not be loaded. Check your internet connection and reload the page. In an emergency, call 112.';
    return;
  }

  sdk.onAuthStateChanged(auth, (user) => {
    // An SOS that is still running must not carry over to the next login.
    if (!user) window.resetSos();
    window.setContactStore(user ? createContactStore(fs, db, user.uid) : null);
    window.setLearnStore(user ? createProgressStore(fs, db, user.uid) : null);
    const alertLog = user ? createAlertLog(fs, db, user.uid) : null;
    window.logSosAlert = alertLog ? (details) => alertLog.add(details) : null;
    authSection.hidden = Boolean(user);
    appArea.hidden = !user;
    userEmail.textContent = user ? user.email : '';
    logoutError.textContent = '';
    authNote.textContent = '';
    authSubmit.disabled = false;
    if (user) {
      authForm.reset();
      setMode(false);
    }
  });

  authForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    if (!email || !password) {
      authError.textContent = 'Please enter your email and password.';
      return;
    }
    authError.textContent = '';
    authSubmit.disabled = true;
    try {
      const action = signingUp ? sdk.createUserWithEmailAndPassword : sdk.signInWithEmailAndPassword;
      await action(auth, email, password);
    } catch (error) {
      authError.textContent = navigator.onLine
        ? MESSAGES[error.code] || 'Something went wrong. Please try again.'
        : NO_INTERNET;
    }
    authSubmit.disabled = false;
  });

  logoutButton.addEventListener('click', async () => {
    try {
      await sdk.signOut(auth);
    } catch {
      logoutError.textContent = 'Could not log out. Please try again.';
    }
  });
}

start();

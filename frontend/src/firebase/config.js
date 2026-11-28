
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCnq9HEvQB8LCMkDG1gDh7hQSe7XfDemhI",
  authDomain: "hershield-ai-80fbc.firebaseapp.com",
  projectId: "hershield-ai-80fbc",
  storageBucket: "hershield-ai-80fbc.firebasestorage.app",
  messagingSenderId: "278909957374",
  appId: "1:278909957374:web:a7b7e174d08045e65ea1af"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);

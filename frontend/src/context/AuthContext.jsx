
import React, { createContext, useContext, useState, useEffect } from "react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
} from "firebase/auth";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "../firebase/config";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Check whether a user is already signed in.
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        setUser({
          uid: firebaseUser.uid,
          name: firebaseUser.displayName || firebaseUser.email.split("@")[0],
          email: firebaseUser.email,
          safetyStatus: "Safe",
        });
      } else {
        setUser(null);
      }

      setLoading(false);
    });

    return unsubscribe;
  }, []);

  // Register a new Firebase user.
  const register = async ({ name, email, password }) => {
    const result = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    await updateProfile(result.user, {
      displayName: name,
    });

    await setDoc(doc(db, "users", result.user.uid), {
      name,
      email,
      safetyStatus: "Safe",
      createdAt: serverTimestamp(),
    });

    const newUser = {
      uid: result.user.uid,
      name,
      email,
      safetyStatus: "Safe",
    };

    setUser(newUser);
    return newUser;
  };

  // Sign in an existing Firebase user.
  const login = async ({ email, password }) => {
    const result = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    const signedInUser = {
      uid: result.user.uid,
      name: result.user.displayName || email.split("@")[0],
      email: result.user.email,
      safetyStatus: "Safe",
    };

    setUser(signedInUser);
    return signedInUser;
  };

  // Update the user's safety status in Firestore.
  const updateSafetyStatus = async (status) => {
    if (!auth.currentUser) return;

    await setDoc(
      doc(db, "users", auth.currentUser.uid),
      {
        safetyStatus: status,
        lastCheckIn: serverTimestamp(),
      },
      { merge: true }
    );

    setUser((currentUser) => ({
      ...currentUser,
      safetyStatus: status,
    }));
  };

  // Sign out.
  const logout = async () => {
    await signOut(auth);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        updateSafetyStatus,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

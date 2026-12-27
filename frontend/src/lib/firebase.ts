import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyBMjxSjucPJYxBnEzcb9EH6w090x26TUhA",
  authDomain: "foodiehub-4e313.firebaseapp.com",
  projectId: "foodiehub-4e313",
  storageBucket: "foodiehub-4e313.firebasestorage.app",
  messagingSenderId: "679017039833",
  appId: "1:679017039833:web:f57fea79866f04deddfbc8",
  measurementId: "G-X20lEYZ1YX",
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
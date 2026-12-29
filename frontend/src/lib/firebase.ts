import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyBMjxsjucPJYxBnEzcb9EH6w09Ox26TUhA",
  authDomain: "foodiehub-4e313.firebaseapp.com",
  projectId: "foodiehub-4e313",
  storageBucket: "foodiehub-4e313.firebasestorage.app",
  messagingSenderId: "679017039833",
  appId: "1:679017039833:web:f57fea79866f04deddfbc8",
  measurementId: "G-X201EYZ1YX"
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
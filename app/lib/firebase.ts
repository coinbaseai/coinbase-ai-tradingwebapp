import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAfzXfQ0eQHv1PvVU_WYAtfM5xPuAIXLDI",
  authDomain: "coinbase-ai--trading.firebaseapp.com",
  projectId: "coinbase-ai--trading",
  storageBucket: "coinbase-ai--trading.firebasestorage.app",
  messagingSenderId: "177563538950",
  appId: "1:177563538950:web:e59a0957e05d3ef5ad1587",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
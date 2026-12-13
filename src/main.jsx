import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { AuthProvider } from "./auth.jsx";
import { NotificationProvider } from "./notifications.jsx";
import { initInstallPrompt, registerServiceWorker } from "./pwa.js";
import "./styles.css";

initInstallPrompt();
registerServiceWorker();

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AuthProvider>
      <NotificationProvider>
        <App />
      </NotificationProvider>
    </AuthProvider>
  </React.StrictMode>,
);

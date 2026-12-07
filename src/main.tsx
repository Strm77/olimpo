import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "@/app/App";
import { setupPlatform } from "@/lib/pwa";
import "./styles/index.css";

setupPlatform();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

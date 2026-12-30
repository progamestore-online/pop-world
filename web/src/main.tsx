import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { GameShell } from "@progamestore/games";
import { App } from "./ui/App.tsx";
import { GameProvider } from "./ui/game.tsx";
import "./index.css";

createRoot(document.getElementById("root")!).render(<StrictMode><GameShell><GameProvider><App /></GameProvider></GameShell></StrictMode>);
if ("serviceWorker" in navigator && import.meta.env.PROD) window.addEventListener("load", () => { void navigator.serviceWorker.register("/sw.js").catch(() => undefined); });

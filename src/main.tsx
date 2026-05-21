import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "@fontsource/inter"; // Default 400 weight
import "@fontsource/inter/600.css"; // Semibold
import "@fontsource/inter/800.css"; // ExtraBold
import "./index.css";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

import React from "react";

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  console.error(error);
  return (
    <html lang="en">
      <body style={{
        background: "linear-gradient(135deg, #0f0c29, #302b63, #24243e)",
        color: "#e0e0e0",
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "'Inter', sans-serif",
        padding: "2rem",
        textAlign: "center",
      }}>
        <div>
          <h1 style={{ fontSize: "2.5rem", marginBottom: "1rem" }}>Something went wrong</h1>
          <p>{error.message ?? "An unexpected error occurred."}</p>
          <details style={{ whiteSpace: "pre-wrap", textAlign: "left" }}>{error.stack}</details>
        </div>
      </body>
    </html>
  );
}

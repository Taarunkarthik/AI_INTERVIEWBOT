/*
  Admin Dashboard – displays all interviews with AI scores, strengths, weaknesses, and video playback.
  Premium dark theme with subtle gradients and hover animations.
*/

import { supabaseAdmin } from "../../lib/supabaseClient";
import React from "react";

type AdminResult = {
  id: string;
  interview_id: string;
  ai_score: number | null;
  strengths: string[] | null;
  weaknesses: string[] | null;
  video_url: string | null;
};

type Interview = {
  id: string;
  user_id: string;
  created_at: string;
  admin_results?: AdminResult[];
};

/**
 * Server‑side component – fetches data using the Supabase service‑role client.
 * The data is rendered directly; no sensitive keys are sent to the browser.
 */
export default async function AdminPage() {
  const { data: interviews, error } = await supabaseAdmin
    .from("interviews")
    .select("*, admin_results(*)")
    .order("created_at", { ascending: false });

  if (error) {
    return (
      <div className="container">
        <h1>Admin Dashboard</h1>
        <p className="error">Failed to load interviews: {error.message}</p>
        <style jsx>{`
          .container { padding: 2rem; color: #fff; background: #111; min-height: 100vh; font-family: 'Inter', sans-serif; }
          .error { color: #ff6b6b; }
        `}</style>
      </div>
    );
  }

  return (
    <div className="dashboard">
      <h1 className="title">Admin Dashboard</h1>
      <div className="tableWrapper">
        <table className="dataTable">
          <thead>
            <tr>
              <th>Interview ID</th>
              <th>User</th>
              <th>Score</th>
              <th>Strengths</th>
              <th>Weaknesses</th>
              <th>Video</th>
            </tr>
          </thead>
          <tbody>
            {interviews?.map((i) => {
              const admin = i.admin_results?.[0];
              return (
                <tr key={i.id} className="row">
                  <td>{i.id}</td>
                  <td>{i.user_id}</td>
                  <td>{admin?.ai_score ?? "—"}</td>
                  <td>{admin?.strengths?.join(", ") ?? "—"}</td>
                  <td>{admin?.weaknesses?.join(", ") ?? "—"}</td>
                  <td>
                    {admin?.video_url ? (
                      <button
                        className="playBtn"
                        onClick={() => window.open(admin.video_url, "_blank")}
                      >
                        ▶ Play
                      </button>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <style jsx>{`
        .dashboard {
          min-height: 100vh;
          padding: 2rem;
          background: linear-gradient(135deg, #0f0c29, #302b63, #24243e);
          color: #e0e0e0;
          font-family: 'Inter', sans-serif;
        }
        .title {
          font-size: 2.5rem;
          text-align: center;
          margin-bottom: 2rem;
          background: linear-gradient(45deg, #ff7e5f, #feb47b);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }
        .tableWrapper {
          overflow-x: auto;
          border-radius: 8px;
          box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        }
        .dataTable {
          width: 100%;
          border-collapse: collapse;
          background: rgba(255,255,255,0.05);
        }
        th, td {
          padding: 0.75rem 1rem;
          text-align: left;
        }
        th {
          background: rgba(255,255,255,0.12);
          font-weight: 600;
          color: #fff;
          position: sticky;
          top: 0;
        }
        .row { transition: background 0.2s ease; }
        .row:hover { background: rgba(255,255,255,0.08); }
        .playBtn {
          background: linear-gradient(45deg, #36d1dc, #5b86e5);
          border: none;
          color: #fff;
          padding: 0.4rem 0.8rem;
          border-radius: 4px;
          cursor: pointer;
          font-weight: 600;
          transition: transform 0.1s ease;
        }
        .playBtn:hover { transform: scale(1.05); }
      `}</style>
    </div>
  );
}

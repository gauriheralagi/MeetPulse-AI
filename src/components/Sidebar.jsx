import React, { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  Brain,
  LayoutDashboard,
  Video,
  FileText,
  CircleHelp,
  BarChart3,
  Bell,
} from "lucide-react";

import "./Sidebar.css";

function getSavedUser() {
  try {
    const user = JSON.parse(
      localStorage.getItem("meetpulse_current_user") || "null"
    );

    return user && typeof user === "object" ? user : {};
  } catch {
    return {};
  }
}

function Sidebar() {
  const navigate = useNavigate();
  const [user, setUser] = useState(getSavedUser);

  useEffect(() => {
    const refreshUser = () => setUser(getSavedUser());

    window.addEventListener("storage", refreshUser);
    window.addEventListener("meetpulse:user-updated", refreshUser);

    return () => {
      window.removeEventListener("storage", refreshUser);
      window.removeEventListener("meetpulse:user-updated", refreshUser);
    };
  }, []);

  const displayName =
    String(user.name || "").trim() ||
    String(user.email || "").split("@")[0] ||
    "User";

  const displayEmail = String(user.email || "").trim();
  const initial = displayName.charAt(0).toUpperCase();

  const workspaceItems = [
    {
      name: "Overview",
      path: "/dashboard",
      icon: LayoutDashboard,
      end: true,
    },
    {
      name: "Meetings",
      path: "/meetings",
      icon: Video,
    },
    {
      name: "Transcripts",
      path: "/transcripts",
      icon: FileText,
    },
  ];

  const insightItems = [
    {
      name: "Questions",
      path: "/questions",
      icon: CircleHelp,
    },
    {
      name: "Analytics",
      path: "/analytics",
      icon: BarChart3,
    },
    {
      name: "Reminders",
      path: "/notifications",
      icon: Bell,
    },
  ];

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="sidebar-logo">
          <Brain size={25} strokeWidth={2.2} />
        </div>

        <div className="sidebar-brand-name">
          <span>MeetPulse</span>
          <small>AI</small>
        </div>
      </div>

      <div className="sidebar-group">
        <div className="sidebar-heading">WORKSPACE</div>

        <nav className="sidebar-menu">
          {workspaceItems.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.end}
                className={({ isActive }) =>
                  `sidebar-link ${isActive ? "sidebar-link-active" : ""}`
                }
              >
                <Icon size={19} />
                <span>{item.name}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="sidebar-group">
        <div className="sidebar-heading">INSIGHTS</div>

        <nav className="sidebar-menu">
          {insightItems.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `sidebar-link ${isActive ? "sidebar-link-active" : ""}`
                }
              >
                <Icon size={19} />
                <span>{item.name}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="sidebar-bottom">
        <button
          type="button"
          className="sidebar-user"
          onClick={() => navigate("/profile")}
          title={displayEmail || displayName}
        >
          <div className="user-avatar">{initial}</div>

          <div className="user-details">
            <strong>{displayName}</strong>
            <span>{displayEmail || "Personal workspace"}</span>
          </div>

          <span className="user-chevron">⌄</span>
        </button>
      </div>
    </aside>
  );
}

export default Sidebar;
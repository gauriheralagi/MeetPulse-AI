import React from "react";
import { Outlet } from "react-router-dom";

import Sidebar from "./Sidebar";
import { ReminderPopup } from "../pages/Notifications";

import "./DashboardLayout.css";

function DashboardLayout() {
  return (
    <div className="dashboard-layout">
      <Sidebar />

      <main className="dashboard-content">
        <Outlet />
      </main>

      <ReminderPopup />
    </div>
  );
}

export default DashboardLayout;
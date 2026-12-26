import React from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";

import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Dashboard from "./pages/Dashboard";
import Meetings from "./pages/Meetings";
import MeetingDetails from "./pages/MeetingDetails";
import Transcript from "./pages/Transcript";
import Questions from "./pages/Questions";
import Analytics from "./pages/Analytics";
import Settings from "./pages/Settings";
import Profile from "./pages/Profile";
import Decisions from "./pages/Decisions";
import ActionItems from "./pages/ActionItems";
import Notifications from "./pages/Notifications";

import DashboardLayout from "./components/DashboardLayout";

import "./App.css";

function RequireAuth({ children }) {
  const location = useLocation();

  const isLoggedIn =
    localStorage.getItem("meetpulse_logged_in") === "true";

  if (!isLoggedIn) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  return children;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public routes */}
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />

        {/* Signed-in pages share the dashboard layout and sidebar */}
        <Route
          element={
            <RequireAuth>
              <DashboardLayout />
            </RequireAuth>
          }
        >
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/meetings" element={<Meetings />} />
          <Route path="/meetings/:id" element={<MeetingDetails />} />
          <Route path="/transcripts" element={<Transcript />} />
          <Route path="/transcripts/:id" element={<Transcript />} />
          <Route path="/questions" element={<Questions />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/decisions" element={<Decisions />} />
          <Route path="/action-items" element={<ActionItems />} />
          <Route path="/notifications" element={<Notifications />} />
        </Route>

        {/* Default route */}
        <Route
          path="/"
          element={<Navigate to="/shooter" replace />}
        />

        {/* Unknown routes */}
        <Route
          path="*"
          element={<Navigate to="/login" replace />}
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
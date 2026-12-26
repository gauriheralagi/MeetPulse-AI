import React, { useEffect, useRef, useState } from "react";
import {
  UserRound,
  Mail,
  BriefcaseBusiness,
  Camera,
  Save,
  Check,
  ShieldCheck,
  LogOut,
  X,
  Settings,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import "./Profile.css";

const emptyProfile = {
  name: "",
  email: "",
  role: "",
  organization: "",
  photo: "",
};

function readCurrentUser() {
  try {
    const user = JSON.parse(
      localStorage.getItem("meetpulse_current_user") || "null"
    );

    return user && typeof user === "object" ? user : {};
  } catch {
    return {};
  }
}

function Profile() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [account] = useState(readCurrentUser);

  const profileStorageKey =
    `meetpulse-profile-${account.id || account.email || "account"}`;

  const accountName =
    String(account.name || "").trim() ||
    String(account.email || "").split("@")[0] ||
    "User";

  const accountEmail = String(account.email || "").trim();

  const [profile, setProfile] = useState({
    ...emptyProfile,
    name: accountName,
    email: accountEmail,
  });

  const [saved, setSaved] = useState(false);
  const [photoError, setPhotoError] = useState("");

  useEffect(() => {
    try {
      const savedProfile = localStorage.getItem(profileStorageKey);

      if (savedProfile) {
        const parsed = JSON.parse(savedProfile);

        setProfile({
          ...emptyProfile,
          ...parsed,

          // Keep these tied to the account that actually signed in.
          name: accountName,
          email: accountEmail,
        });
      }
    } catch {
      localStorage.removeItem(profileStorageKey);
    }
  }, [profileStorageKey, accountName, accountEmail]);

  const profileInitial = accountName.charAt(0).toUpperCase();

  const handleChange = (event) => {
    const { name, value } = event.target;

    setProfile((current) => ({
      ...current,
      [name]: value,
    }));

    setSaved(false);
  };

  const handlePhotoChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setPhotoError("Profile photo must be smaller than 2 MB.");
      return;
    }

    if (!file.type.startsWith("image/")) {
      setPhotoError("Please select a JPG or PNG image.");
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      setProfile((current) => ({
        ...current,
        photo: reader.result,
      }));

      setPhotoError("");
      setSaved(false);
    };

    reader.readAsDataURL(file);
  };

  const removePhoto = () => {
    setProfile((current) => ({
      ...current,
      photo: "",
    }));

    setSaved(false);
  };

  const handleSave = (event) => {
    event.preventDefault();

    const profileToSave = {
      ...profile,

      // Do not let browser-saved profile data replace login identity.
      name: accountName,
      email: accountEmail,
    };

    localStorage.setItem(
      profileStorageKey,
      JSON.stringify(profileToSave)
    );

    setProfile(profileToSave);
    setSaved(true);

    window.setTimeout(() => setSaved(false), 2500);
  };

  const handleSignOut = () => {
    localStorage.removeItem("meetpulse_logged_in");
    localStorage.removeItem("meetpulse_user");
    localStorage.removeItem("meetpulse_current_user");

    navigate("/login", { replace: true });
  };

  return (
    <div className="profile-page">
      <header className="profile-header">
        <div className="profile-header-left">
          <div>
            <span className="profile-label">ACCOUNT</span>
            <h1>Profile</h1>
            <p>Manage your personal information</p>
          </div>
        </div>

        <div className="profile-header-actions">
          <button
            type="button"
            className="profile-settings-btn"
            onClick={() => navigate("/settings")}
          >
            <Settings size={15} />
            Settings
          </button>

          <button
            type="button"
            className="profile-signout"
            onClick={handleSignOut}
          >
            <LogOut size={15} />
            Sign out
          </button>
        </div>
      </header>

      <main className="profile-container">
        <section className="profile-summary-card">
          <div className="profile-summary-photo">
            {profile.photo ? (
              <img src={profile.photo} alt={accountName} />
            ) : (
              profileInitial
            )}
          </div>

          <div>
            <h2>{accountName}</h2>
            <p>{profile.role || "MeetPulse member"}</p>
            <span>{accountEmail || "No email found for this account"}</span>
          </div>

          <div className="profile-member-badge">
            <ShieldCheck size={15} />
            Personal workspace
          </div>
        </section>

        <section className="profile-card">
          <div className="profile-heading">
            <h2>Personal information</h2>
            <p>
              Your name and email are taken from the account you signed in
              with.
            </p>
          </div>

          <div className="profile-photo-section">
            <div className="profile-avatar">
              {profile.photo ? (
                <img src={profile.photo} alt={accountName} />
              ) : (
                <UserRound size={38} />
              )}
            </div>

            <div className="profile-photo-info">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg"
                className="profile-file-input"
                onChange={handlePhotoChange}
              />

              <button
                type="button"
                className="change-photo-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                <Camera size={14} />
                Change photo
              </button>

              {profile.photo && (
                <button
                  type="button"
                  className="remove-photo-btn"
                  onClick={removePhoto}
                >
                  <X size={13} />
                  Remove
                </button>
              )}

              <p>JPG or PNG · Maximum 2 MB</p>

              {photoError && (
                <span className="photo-error">{photoError}</span>
              )}
            </div>
          </div>

          <form className="profile-form" onSubmit={handleSave}>
            <div className="profile-field">
              <label htmlFor="profile-name">Full name</label>
              <div className="profile-input">
                <UserRound size={15} />
                <input
                  id="profile-name"
                  type="text"
                  value={accountName}
                  readOnly
                />
              </div>
            </div>

            <div className="profile-field">
              <label htmlFor="profile-email">Email address</label>
              <div className="profile-input">
                <Mail size={15} />
                <input
                  id="profile-email"
                  type="email"
                  value={accountEmail}
                  readOnly
                />
              </div>
            </div>

            <div className="profile-field">
              <label htmlFor="profile-role">Role</label>
              <div className="profile-input">
                <BriefcaseBusiness size={15} />
                <input
                  id="profile-role"
                  type="text"
                  name="role"
                  value={profile.role}
                  onChange={handleChange}
                  placeholder="For example, Project manager"
                />
              </div>
            </div>

            <div className="profile-field">
              <label htmlFor="profile-organization">Organization</label>
              <div className="profile-input">
                <BriefcaseBusiness size={15} />
                <input
                  id="profile-organization"
                  type="text"
                  name="organization"
                  value={profile.organization}
                  onChange={handleChange}
                  placeholder="Your organization"
                />
              </div>
            </div>

            <div className="profile-actions">
              {saved && (
                <span className="profile-success">
                  <Check size={14} />
                  Profile saved
                </span>
              )}

              <button type="submit" className="save-profile-btn">
                <Save size={15} />
                Save changes
              </button>
            </div>
          </form>
        </section>

        <section className="profile-security-card">
          <ShieldCheck size={20} />
          <div>
            <h2>Account security</h2>
            <p>
              Your sign-in name and email come from your MeetPulse account.
              Role, organization, and photo are saved separately for this
              account in this browser.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

export default Profile;
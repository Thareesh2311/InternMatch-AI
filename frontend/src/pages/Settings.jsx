
import {
  Settings as SettingsIcon,
  Bell,
  BriefcaseBusiness,
  ShieldCheck,
  RotateCcw,
  Save
} from "lucide-react";

import useLocalStorage from "../hooks/useLocalStorage";
import "../styles/settings.css";

const initialSettings = {
  preferredRoles: "",
  preferredLocations: "",
  workMode: "Any",
  minimumStipend: "",
  emailNotifications: true,
  applicationUpdates: true,
  internshipRecommendations: true,
  weeklyDigest: false,
  profileVisibility: "Private",
  allowMatching: true
};

export default function Settings() {
  const [settings, setSettings] = useLocalStorage(
    "internmatch_student_settings",
    initialSettings
  );

  const updateSetting = (field, value) => {
    setSettings((previous) => ({
      ...previous,
      [field]: value
    }));
  };

  const handleSave = (event) => {
    event.preventDefault();
    alert("Your settings have been saved successfully!");
  };

  const handleReset = () => {
    const confirmed = window.confirm(
      "Are you sure you want to reset all your settings?"
    );

    if (confirmed) {
      setSettings(initialSettings);
    }
  };

  return (
    <div className="settings-page">
      <div className="settings-header">
        <div>
          <span className="settings-eyebrow">
            INTERNMATCH AI / ACCOUNT
          </span>
          <h1>Settings</h1>
          <p>Manage your internship preferences and account settings.</p>
        </div>

        <div className="settings-header-icon">
          <SettingsIcon size={25} />
        </div>
      </div>

      <form onSubmit={handleSave}>
        <section className="settings-section">
          <div className="settings-section-heading">
            <BriefcaseBusiness size={21} />
            <div>
              <h2>Internship Preferences</h2>
              <p>Tell us what opportunities you are looking for.</p>
            </div>
          </div>

          <div className="settings-form-grid">
            <label className="settings-full-width">
              Preferred Job Roles
              <input
                value={settings.preferredRoles}
                onChange={(e) =>
                  updateSetting("preferredRoles", e.target.value)
                }
                placeholder="Python Developer, Data Scientist, ML Engineer"
              />
              <span>Separate multiple roles with commas.</span>
            </label>

            <label className="settings-full-width">
              Preferred Locations
              <input
                value={settings.preferredLocations}
                onChange={(e) =>
                  updateSetting("preferredLocations", e.target.value)
                }
                placeholder="Hyderabad, Bengaluru, Remote"
              />
              <span>Enter cities or remote locations separated by commas.</span>
            </label>

            <label>
              Preferred Work Mode
              <select
                value={settings.workMode}
                onChange={(e) =>
                  updateSetting("workMode", e.target.value)
                }
              >
                <option value="Any">Any</option>
                <option value="Remote">Remote</option>
                <option value="Hybrid">Hybrid</option>
                <option value="On-site">On-site</option>
              </select>
            </label>

            <label>
              Minimum Monthly Stipend (₹)
              <input
                type="number"
                min="0"
                value={settings.minimumStipend}
                onChange={(e) =>
                  updateSetting("minimumStipend", e.target.value)
                }
                placeholder="Example: 10000"
              />
            </label>
          </div>
        </section>

        <section className="settings-section">
          <div className="settings-section-heading">
            <Bell size={21} />
            <div>
              <h2>Notification Preferences</h2>
              <p>Choose which updates you want to receive.</p>
            </div>
          </div>

          <div className="settings-option-list">
            <label className="settings-option">
              <div>
                <strong>Email Notifications</strong>
                <span>Receive account-related updates through email.</span>
              </div>

              <input
                type="checkbox"
                checked={settings.emailNotifications}
                onChange={(e) =>
                  updateSetting("emailNotifications", e.target.checked)
                }
              />
            </label>

            <label className="settings-option">
              <div>
                <strong>Application Updates</strong>
                <span>Get notified about changes to tracked applications.</span>
              </div>

              <input
                type="checkbox"
                checked={settings.applicationUpdates}
                onChange={(e) =>
                  updateSetting("applicationUpdates", e.target.checked)
                }
              />
            </label>

            <label className="settings-option">
              <div>
                <strong>Internship Recommendations</strong>
                <span>Receive recommendations based on your interests.</span>
              </div>

              <input
                type="checkbox"
                checked={settings.internshipRecommendations}
                onChange={(e) =>
                  updateSetting("internshipRecommendations", e.target.checked)
                }
              />
            </label>

            <label className="settings-option">
              <div>
                <strong>Weekly Digest</strong>
                <span>Receive a weekly summary of opportunities.</span>
              </div>

              <input
                type="checkbox"
                checked={settings.weeklyDigest}
                onChange={(e) =>
                  updateSetting("weeklyDigest", e.target.checked)
                }
              />
            </label>
          </div>
        </section>

        <section className="settings-section">
          <div className="settings-section-heading">
            <ShieldCheck size={21} />
            <div>
              <h2>Privacy Settings</h2>
              <p>Control how your profile information is used.</p>
            </div>
          </div>

          <div className="settings-form-grid">
            <label className="settings-full-width">
              Profile Visibility
              <select
                value={settings.profileVisibility}
                onChange={(e) =>
                  updateSetting("profileVisibility", e.target.value)
                }
              >
                <option value="Private">Private</option>
                <option value="Recruiters">Recruiters only</option>
                <option value="Public">Public</option>
              </select>
              <span>
                This is a saved preference only; visibility enforcement
                requires backend integration.
              </span>
            </label>

            <label className="settings-option settings-full-width">
              <div>
                <strong>Allow AI Internship Matching</strong>
                <span>
                  Allow your profile skills and preferences to be used
                  for internship matching.
                </span>
              </div>

              <input
                type="checkbox"
                checked={settings.allowMatching}
                onChange={(e) =>
                  updateSetting("allowMatching", e.target.checked)
                }
              />
            </label>
          </div>
        </section>

        <div className="settings-actions">
          <button
            type="button"
            className="settings-reset-button"
            onClick={handleReset}
          >
            <RotateCcw size={16} />
            Reset Settings
          </button>

          <button type="submit" className="settings-save-button">
            <Save size={17} />
            Save Settings
          </button>
        </div>
      </form>
    </div>
  );
}

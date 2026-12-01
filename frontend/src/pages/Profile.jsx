
import { useMemo, useState } from "react";
import {
  UserRound,
  GraduationCap,
  Code,
  BriefcaseBusiness,
  FolderKanban,
  FileText,
  Save,
  Plus,
  X,
} from "lucide-react";

import useLocalStorage from "../hooks/useLocalStorage";
import "../styles/profile.css";

const initialProfile = {
  fullName: "",
  email: "",
  phone: "",
  location: "",
  headline: "",
  linkedin: "",
  github: "",
  college: "",
  degree: "",
  fieldOfStudy: "",
  graduationYear: "",
  skills: [],
  experience: "",
  projects: [],
  resumeFileName: ""
};

export default function Profile() {
  const [profile, setProfile] = useLocalStorage(
    "internmatch_student_profile",
    initialProfile
  );

  const [skillInput, setSkillInput] = useState("");
  const [projectInput, setProjectInput] = useState({
    name: "",
    description: "",
    technologies: ""
  });

  const [showProjectForm, setShowProjectForm] = useState(false);

  const updateField = (field, value) => {
    setProfile((previous) => ({
      ...previous,
      [field]: value
    }));
  };

  const completionItems = useMemo(() => [
    Boolean(profile.fullName.trim()),
    Boolean(profile.email.trim()),
    Boolean(profile.phone.trim()),
    Boolean(profile.location.trim()),
    Boolean(profile.headline.trim()),
    Boolean(profile.linkedin.trim() || profile.github.trim()),
    Boolean(profile.college.trim()),
    Boolean(profile.degree.trim()),
    Boolean(profile.fieldOfStudy.trim()),
    Boolean(profile.graduationYear),
    profile.skills.length > 0,
    Boolean(profile.experience.trim()),
    profile.projects.length > 0,
    Boolean(profile.resumeFileName)
  ], [profile]);

  const completion = Math.round(
    (completionItems.filter(Boolean).length / completionItems.length) * 100
  );

  const addSkill = () => {
    const skill = skillInput.trim();

    if (!skill) return;

    const exists = profile.skills.some(
      (item) => item.toLowerCase() === skill.toLowerCase()
    );

    if (exists) {
      alert("This skill has already been added.");
      return;
    }

    updateField("skills", [...profile.skills, skill]);
    setSkillInput("");
  };

  const removeSkill = (skillToRemove) => {
    updateField(
      "skills",
      profile.skills.filter((skill) => skill !== skillToRemove)
    );
  };

  const addProject = (event) => {
    event.preventDefault();

    if (!projectInput.name.trim()) {
      alert("Please enter a project name.");
      return;
    }

    const newProject = {
      id: `${Date.now()}`,
      name: projectInput.name.trim(),
      description: projectInput.description.trim(),
      technologies: projectInput.technologies
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
    };

    updateField("projects", [...profile.projects, newProject]);

    setProjectInput({
      name: "",
      description: "",
      technologies: ""
    });

    setShowProjectForm(false);
  };

  const removeProject = (id) => {
    updateField(
      "projects",
      profile.projects.filter((project) => project.id !== id)
    );
  };

  const handleResume = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    const extension = file.name.split(".").pop().toLowerCase();

    if (!["pdf", "doc", "docx"].includes(extension)) {
      alert("Please upload a PDF, DOC or DOCX resume.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert("Resume size must be 5 MB or less.");
      event.target.value = "";
      return;
    }

    updateField("resumeFileName", file.name);
    event.target.value = "";
  };

  const handleSave = (event) => {
    event.preventDefault();
    alert("Your profile has been saved successfully!");
  };

  return (
    <div className="profile-page">
      <div className="profile-header">
        <div>
          <span className="profile-eyebrow">INTERNMATCH AI / ACCOUNT</span>
          <h1>My Profile</h1>
          <p>Manage your professional information and student profile.</p>
        </div>

        <div className="profile-avatar">
          {profile.fullName.trim()
            ? profile.fullName.trim().charAt(0).toUpperCase()
            : "S"}
        </div>
      </div>

      <div className="profile-completion-card">
        <div className="completion-heading">
          <div>
            <span>PROFILE COMPLETION</span>
            <h2>Build your professional profile</h2>
            <p>
              Complete your details to help improve your internship matching.
            </p>
          </div>

          <strong>{completion}%</strong>
        </div>

        <div className="completion-track">
          <div
            className="completion-progress"
            style={{ width: `${completion}%` }}
          />
        </div>

        <span className="completion-caption">
          {completion === 100
            ? "Your profile is complete!"
            : `${completionItems.filter(Boolean).length} of ${completionItems.length} profile items completed`}
        </span>
      </div>

      <form onSubmit={handleSave} className="profile-form">
        <section className="profile-section">
          <div className="profile-section-heading">
            <UserRound size={20} />
            <div>
              <h2>Personal Information</h2>
              <p>Your basic contact and professional details.</p>
            </div>
          </div>

          <div className="profile-form-grid">
            <label>
              Full Name
              <input
                value={profile.fullName}
                onChange={(e) => updateField("fullName", e.target.value)}
                placeholder="Enter your full name"
              />
            </label>

            <label>
              Email Address
              <input
                type="email"
                value={profile.email}
                onChange={(e) => updateField("email", e.target.value)}
                placeholder="you@example.com"
              />
            </label>

            <label>
              Phone Number
              <input
                type="tel"
                value={profile.phone}
                onChange={(e) => updateField("phone", e.target.value)}
                placeholder="Enter phone number"
              />
            </label>

            <label>
              Location
              <input
                value={profile.location}
                onChange={(e) => updateField("location", e.target.value)}
                placeholder="City, State"
              />
            </label>

            <label className="profile-full-width">
              Professional Headline
              <input
                value={profile.headline}
                onChange={(e) => updateField("headline", e.target.value)}
                placeholder="Example: Computer Science Student | Python Developer"
              />
            </label>

            <label>
              LinkedIn Profile
              <input
                type="url"
                value={profile.linkedin}
                onChange={(e) => updateField("linkedin", e.target.value)}
                placeholder="https://linkedin.com/in/yourprofile"
              />
            </label>

            <label>
              GitHub Profile
              <input
                type="url"
                value={profile.github}
                onChange={(e) => updateField("github", e.target.value)}
                placeholder="https://github.com/yourusername"
              />
            </label>
          </div>
        </section>

        <section className="profile-section">
          <div className="profile-section-heading">
            <GraduationCap size={20} />
            <div>
              <h2>Education</h2>
              <p>Add your current or most recent qualification.</p>
            </div>
          </div>

          <div className="profile-form-grid">
            <label className="profile-full-width">
              College / University
              <input
                value={profile.college}
                onChange={(e) => updateField("college", e.target.value)}
                placeholder="Enter college or university"
              />
            </label>

            <label>
              Degree
              <select
                value={profile.degree}
                onChange={(e) => updateField("degree", e.target.value)}
              >
                <option value="">Select degree</option>
                <option value="B.Tech">B.Tech</option>
                <option value="B.E">B.E</option>
                <option value="B.Sc">B.Sc</option>
                <option value="BCA">BCA</option>
                <option value="M.Tech">M.Tech</option>
                <option value="MCA">MCA</option>
                <option value="M.Sc">M.Sc</option>
                <option value="Other">Other</option>
              </select>
            </label>

            <label>
              Field of Study
              <input
                value={profile.fieldOfStudy}
                onChange={(e) => updateField("fieldOfStudy", e.target.value)}
                placeholder="Computer Science"
              />
            </label>

            <label>
              Graduation Year
              <input
                type="number"
                min="2000"
                max="2100"
                value={profile.graduationYear}
                onChange={(e) => updateField("graduationYear", e.target.value)}
                placeholder="2027"
              />
            </label>
          </div>
        </section>

        <section className="profile-section">
          <div className="profile-section-heading">
            <Code size={20} />
            <div>
              <h2>Technical Skills</h2>
              <p>Add the technologies and skills you know.</p>
            </div>
          </div>

          <div className="skill-entry">
            <input
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addSkill();
                }
              }}
              placeholder="Example: Python, React, SQL..."
            />

            <button type="button" onClick={addSkill}>
              <Plus size={17} />
              Add Skill
            </button>
          </div>

          <div className="profile-skill-list">
            {profile.skills.map((skill) => (
              <span className="profile-skill-chip" key={skill}>
                {skill}
                <button
                  type="button"
                  onClick={() => removeSkill(skill)}
                  aria-label={`Remove ${skill}`}
                >
                  <X size={13} />
                </button>
              </span>
            ))}

            {profile.skills.length === 0 && (
              <p className="profile-muted">
                No skills added yet.
              </p>
            )}
          </div>
        </section>

        <section className="profile-section">
          <div className="profile-section-heading">
            <BriefcaseBusiness size={20} />
            <div>
              <h2>Experience</h2>
              <p>Describe your internship or professional experience.</p>
            </div>
          </div>

          <label className="profile-textarea-label">
            Experience Details
            <textarea
              rows="5"
              value={profile.experience}
              onChange={(e) => updateField("experience", e.target.value)}
              placeholder="Describe your internships, responsibilities, achievements or relevant experience..."
            />
          </label>
        </section>

        <section className="profile-section">
          <div className="profile-section-heading">
            <FolderKanban size={20} />
            <div>
              <h2>Projects</h2>
              <p>Showcase projects that demonstrate your skills.</p>
            </div>
          </div>

          <div className="profile-project-list">
            {profile.projects.map((project) => (
              <div className="profile-project-card" key={project.id}>
                <div>
                  <h3>{project.name}</h3>
                  <p>{project.description || "No description added."}</p>

                  <div className="profile-project-tags">
                    {project.technologies.map((technology) => (
                      <span key={technology}>{technology}</span>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  className="profile-remove-button"
                  onClick={() => removeProject(project.id)}
                  aria-label={`Remove ${project.name}`}
                >
                  <X size={17} />
                </button>
              </div>
            ))}
          </div>

          {showProjectForm ? (
            <div className="profile-project-form">
              <label>
                Project Name
                <input
                  value={projectInput.name}
                  onChange={(e) =>
                    setProjectInput((previous) => ({
                      ...previous,
                      name: e.target.value
                    }))
                  }
                  placeholder="Enter project name"
                />
              </label>

              <label>
                Description
                <textarea
                  rows="3"
                  value={projectInput.description}
                  onChange={(e) =>
                    setProjectInput((previous) => ({
                      ...previous,
                      description: e.target.value
                    }))
                  }
                  placeholder="Describe your project"
                />
              </label>

              <label>
                Technologies
                <input
                  value={projectInput.technologies}
                  onChange={(e) =>
                    setProjectInput((previous) => ({
                      ...previous,
                      technologies: e.target.value
                    }))
                  }
                  placeholder="React, Node.js, MongoDB"
                />
              </label>

              <div className="profile-project-actions">
                <button type="button" onClick={() => setShowProjectForm(false)}>
                  Cancel
                </button>

                <button type="button" onClick={addProject}>
                  Add Project
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="profile-add-project"
              onClick={() => setShowProjectForm(true)}
            >
              <Plus size={17} />
              Add Project
            </button>
          )}
        </section>

        <section className="profile-section">
          <div className="profile-section-heading">
            <FileText size={20} />
            <div>
              <h2>Resume</h2>
              <p>Keep your resume file information up to date.</p>
            </div>
          </div>

          <div className="profile-resume-upload">
            <div className="profile-resume-icon">
              <FileText size={24} />
            </div>

            <div className="profile-resume-info">
              <strong>
                {profile.resumeFileName || "No resume uploaded"}
              </strong>
              <span>PDF, DOC or DOCX · Maximum 5 MB</span>
            </div>

            <label className="profile-resume-button">
              Choose File
              <input
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={handleResume}
              />
            </label>
          </div>

          {profile.resumeFileName && (
            <button
              type="button"
              className="profile-remove-resume"
              onClick={() => updateField("resumeFileName", "")}
            >
              Remove resume information
            </button>
          )}
        </section>

        <div className="profile-save-area">
          <span>Your changes are stored in this browser.</span>

          <button type="submit">
            <Save size={17} />
            Save Profile
          </button>
        </div>
      </form>
    </div>
  );
}

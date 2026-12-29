import { useState } from "react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name || "");
  const [department, setDepartment] = useState(user?.department || "");
  const [year, setYear] = useState(user?.year ?? "");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setNotice("");
    setError("");
    setSaving(true);
    try {
      const body = { name: name.trim(), department: department.trim() };
      body.year = year === "" ? null : Number(year);

      const res = await apiRequest("/api/users/me", {
        method: "PUT",
        body,
      });
      setUser(res.data.user);
      setNotice("Profile updated.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="container">
      <div className="card" style={{ maxWidth: 560, margin: "0 auto" }}>
        <div className="row-gap" style={{ justifyContent: "space-between", marginBottom: "1rem" }}>
          <h1 style={{ margin: 0 }}>My Profile</h1>
          <span className="badge badge-verified">Active</span>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {notice && <div className="alert alert-success">{notice}</div>}

        <form className="form-grid" onSubmit={handleSave}>
          <div className="field">
            <label>Email</label>
            <input className="input" value={user?.email || ""} disabled />
          </div>

          <div className="field">
            <label>Role</label>
            <input className="input" value={user?.role || ""} disabled />
          </div>

          <div className="field">
            <label htmlFor="prof-name">Name</label>
            <input
              id="prof-name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              minLength={2}
              required
            />
          </div>

          <div className="form-row">
            <div className="field">
              <label htmlFor="prof-dept">Department</label>
              <input
                id="prof-dept"
                className="input"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="prof-year">Year (1–6)</label>
              <input
                id="prof-year"
                type="number"
                min={1}
                max={6}
                className="input"
                value={year}
                onChange={(e) => setYear(e.target.value)}
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving..." : "Save Profile"}
          </button>
        </form>
      </div>
    </div>
  );
}

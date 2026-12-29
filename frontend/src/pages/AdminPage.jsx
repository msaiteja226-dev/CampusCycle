import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function AdminPage() {
  const { user } = useAuth();
  const [reports, setReports] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Quick moderation tools
  const [targetUserId, setTargetUserId] = useState("");
  const [targetRole, setTargetRole] = useState("moderator");

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = statusFilter ? `?status=${statusFilter}&limit=50` : "?limit=50";
      const res = await apiRequest(`/api/admin/reports${qs}`);
      setReports(res.data.reports);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleReviewReport = async (reportId, status) => {
    setError("");
    setNotice("");
    try {
      await apiRequest(`/api/admin/reports/${reportId}`, {
        method: "PATCH",
        body: { status },
      });
      setNotice(`Report marked as ${status}.`);
      await loadReports();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleHideListing = async (listingId) => {
    setError("");
    setNotice("");
    try {
      await apiRequest(`/api/admin/listings/${listingId}/hide`, {
        method: "PATCH",
        body: { reason: "Hidden by moderation" },
      });
      setNotice("Listing hidden by moderation.");
      await loadReports();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUserStatus = async (isActive) => {
    if (!targetUserId.trim()) return;
    setError("");
    setNotice("");
    try {
      const res = await apiRequest(`/api/admin/users/${targetUserId.trim()}/status`, {
        method: "PATCH",
        body: { isActive },
      });
      setNotice(res.message);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRoleUpdate = async (e) => {
    e.preventDefault();
    if (!targetUserId.trim()) return;
    setError("");
    setNotice("");
    try {
      const res = await apiRequest(`/api/admin/users/${targetUserId.trim()}/role`, {
        method: "PATCH",
        body: { role: targetRole },
      });
      setNotice(res.message);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <h1>Moderation &amp; Admin</h1>
          <p className="muted" style={{ margin: 0 }}>
            Review reported listings, hide policy violations, and manage user access.
          </p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="card" style={{ marginBottom: "1.25rem" }}>
        <div className="row-gap" style={{ justifyContent: "space-between", marginBottom: "1rem" }}>
          <h2 style={{ margin: 0, fontSize: "1.15rem" }}>Listing Reports</h2>
          <select
            className="select"
            style={{ width: "auto" }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="reviewed">Reviewed</option>
            <option value="resolved">Resolved</option>
            <option value="dismissed">Dismissed</option>
          </select>
        </div>

        {loading ? (
          <div>Loading reports...</div>
        ) : reports.length === 0 ? (
          <div>No reports found.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Listing</th>
                  <th>Reason</th>
                  <th>Reporter</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((rep) => (
                  <tr key={rep._id}>
                    <td>
                      <strong>{rep.listing?.title || "Listing"}</strong>
                      <div className="muted">Status: {rep.listing?.status}</div>
                    </td>
                    <td>
                      {rep.reason}
                      {rep.details && <div className="muted">{rep.details}</div>}
                    </td>
                    <td>{rep.reporter?.name || rep.reporter?.email}</td>
                    <td>
                      <span className={`badge badge-${rep.status}`}>{rep.status}</span>
                    </td>
                    <td>
                      <div className="row-gap">
                        {rep.listing?._id && rep.listing?.status !== "hidden" && (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleHideListing(rep.listing._id)}
                          >
                            Hide Listing
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleReviewReport(rep._id, "resolved")}
                        >
                          Resolve
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleReviewReport(rep._id, "dismissed")}
                        >
                          Dismiss
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0, fontSize: "1.15rem" }}>User Moderation</h2>
        <p className="muted">
          {user?.role === "admin"
            ? "Admins can suspend/activate users and assign roles."
            : "Moderators can suspend or activate student accounts."}
        </p>

        <div className="form-grid" style={{ maxWidth: 460 }}>
          <div className="field">
            <label htmlFor="target-user">Target User ID</label>
            <input
              id="target-user"
              className="input"
              value={targetUserId}
              onChange={(e) => setTargetUserId(e.target.value)}
              placeholder="Paste MongoDB User ObjectId"
            />
          </div>

          <div className="row-gap">
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => handleUserStatus(false)}
            >
              Suspend User
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => handleUserStatus(true)}
            >
              Activate User
            </button>
          </div>

          {user?.role === "admin" && (
            <form className="row-gap" onSubmit={handleRoleUpdate}>
              <select
                className="select"
                style={{ width: "auto" }}
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
              >
                <option value="student">student</option>
                <option value="moderator">moderator</option>
                <option value="admin">admin</option>
              </select>
              <button type="submit" className="btn btn-secondary btn-sm">
                Update Role
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function RequestsPage() {
  const { user } = useAuth();
  const [direction, setDirection] = useState("all");
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiRequest(`/api/requests?direction=${direction}&limit=50`);
      setRequests(res.data.requests);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [direction]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const handleStatus = async (requestId, status) => {
    setError("");
    setNotice("");
    try {
      const res = await apiRequest(`/api/requests/${requestId}/status`, {
        method: "PATCH",
        body: { status },
      });
      setNotice(res.message);
      await loadRequests();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleConfirm = async (requestId) => {
    setError("");
    setNotice("");
    try {
      const res = await apiRequest(`/api/requests/${requestId}/confirm`, {
        method: "POST",
      });
      setNotice(res.message);
      await loadRequests();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <h1>Requests &amp; Handovers</h1>
          <p className="muted" style={{ margin: 0 }}>
            Manage incoming and outgoing requests and confirm campus handovers.
          </p>
        </div>
      </div>

      <div className="tabs">
        {["all", "incoming", "outgoing"].map((dir) => (
          <button
            key={dir}
            type="button"
            className={`tab-btn ${direction === dir ? "active" : ""}`}
            onClick={() => setDirection(dir)}
          >
            {dir.charAt(0).toUpperCase() + dir.slice(1)}
          </button>
        ))}
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      {loading ? (
        <div className="card">Loading requests...</div>
      ) : requests.length === 0 ? (
        <div className="card">No requests found.</div>
      ) : (
        <div className="form-grid">
          {requests.map((reqItem) => {
            const isOwner = reqItem.listing?.owner === user?.id;
            const isRequester = reqItem.requester?._id === user?.id;
            const ownerConfirmed = Boolean(reqItem.handoverConfirmations?.ownerConfirmedAt);
            const requesterConfirmed = Boolean(
              reqItem.handoverConfirmations?.requesterConfirmedAt
            );

            return (
              <div key={reqItem._id} className="card">
                <div className="row-gap" style={{ justifyContent: "space-between" }}>
                  <div>
                    <Link to={`/listings/${reqItem.listing?._id}`} style={{ fontWeight: 700 }}>
                      {reqItem.listing?.title || "Listing"}
                    </Link>
                    <div className="muted">
                      {isOwner ? "Incoming from" : "Outgoing to listing · Requested by"}{" "}
                      <strong>{reqItem.requester?.name}</strong>
                      {reqItem.offeredListing
                        ? ` · Offered: ${reqItem.offeredListing.title}`
                        : ""}
                    </div>
                  </div>
                  <span className={`badge badge-${reqItem.status}`}>{reqItem.status}</span>
                </div>

                {reqItem.message && (
                  <p style={{ margin: "0.6rem 0 0" }} className="muted">
                    &ldquo;{reqItem.message}&rdquo;
                  </p>
                )}

                {reqItem.status === "accepted" && (
                  <div className="row-gap" style={{ marginTop: "0.75rem" }}>
                    <span className={`badge ${ownerConfirmed ? "badge-verified" : "badge-pending"}`}>
                      Owner confirmed: {ownerConfirmed ? "Yes" : "No"}
                    </span>
                    <span
                      className={`badge ${requesterConfirmed ? "badge-verified" : "badge-pending"}`}
                    >
                      Requester confirmed: {requesterConfirmed ? "Yes" : "No"}
                    </span>
                  </div>
                )}

                <div className="row-gap" style={{ marginTop: "0.9rem" }}>
                  {reqItem.status === "pending" && isOwner && (
                    <>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => handleStatus(reqItem._id, "accepted")}
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleStatus(reqItem._id, "rejected")}
                      >
                        Reject
                      </button>
                    </>
                  )}

                  {reqItem.status === "pending" && isRequester && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleStatus(reqItem._id, "cancelled")}
                    >
                      Cancel Request
                    </button>
                  )}

                  {reqItem.status === "accepted" && (
                    <>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={(isOwner && ownerConfirmed) || (isRequester && requesterConfirmed)}
                        onClick={() => handleConfirm(reqItem._id)}
                      >
                        {(isOwner && ownerConfirmed) || (isRequester && requesterConfirmed)
                          ? "Confirmed by You"
                          : "Confirm Handover"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleStatus(reqItem._id, "cancelled")}
                      >
                        Cancel Accepted
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

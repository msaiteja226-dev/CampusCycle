import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import AuthImage from "../components/AuthImage";

export default function ListingDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [listing, setListing] = useState(null);
  const [myAvailableListings, setMyAvailableListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Request form
  const [requestMsg, setRequestMsg] = useState("");
  const [offeredListing, setOfferedListing] = useState("");

  // Edit form
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editPrice, setEditPrice] = useState(0);

  // Report form
  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportDetails, setReportDetails] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiRequest(`/api/listings/${id}`);
      const item = res.data.listing;
      setListing(item);
      setEditTitle(item.title);
      setEditDesc(item.description);
      setEditPrice(item.price);

      if (item.type === "exchange" && user) {
        const mineRes = await apiRequest("/api/listings?limit=50");
        const mine = mineRes.data.listings.filter(
          (l) => l.owner?._id === user.id && l._id !== item._id
        );
        setMyAvailableListings(mine);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id, user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const isOwner = listing && user && listing.owner?._id === user.id;

  const handleRequestSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      const body = { message: requestMsg };
      if (listing.type === "exchange") {
        body.offeredListing = offeredListing;
      }
      await apiRequest(`/api/listings/${id}/requests`, {
        method: "POST",
        body,
      });
      setNotice("Request submitted! Track it in the Requests tab.");
      setRequestMsg("");
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      const body = {
        title: editTitle,
        description: editDesc,
      };
      if (listing.type === "sale") {
        body.price = Number(editPrice);
      }
      await apiRequest(`/api/listings/${id}`, {
        method: "PUT",
        body,
      });
      setEditing(false);
      setNotice("Listing updated.");
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Delete this listing?")) return;
    setError("");
    try {
      await apiRequest(`/api/listings/${id}`, { method: "DELETE" });
      navigate("/");
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUploadMore = async (e) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;
    setError("");
    setNotice("");
    try {
      const fd = new FormData();
      selected.forEach((f) => fd.append("images", f));
      await apiRequest(`/api/listings/${id}/images`, {
        method: "POST",
        body: fd,
        isFormData: true,
      });
      setNotice("Images uploaded.");
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      await apiRequest("/api/reports", {
        method: "POST",
        body: {
          listing: id,
          reason: reportReason,
          details: reportDetails,
        },
      });
      setShowReport(false);
      setReportReason("");
      setReportDetails("");
      setNotice("Report submitted for moderation review.");
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) {
    return (
      <div className="container">
        <div className="card">Loading listing...</div>
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="container">
        <div className="alert alert-error">{error || "Listing not found"}</div>
        <Link to="/" className="btn btn-secondary">
          Back to Browse
        </Link>
      </div>
    );
  }

  return (
    <div className="container">
      <div style={{ marginBottom: "1rem" }}>
        <Link to="/">&larr; Back to Browse</Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="card" style={{ display: "grid", gap: "1.25rem" }}>
        <div className="row-gap" style={{ justifyContent: "space-between" }}>
          <div className="row-gap">
            <span className={`badge badge-${listing.status}`}>{listing.status}</span>
            <span className={`badge badge-${listing.type}`}>{listing.type}</span>
            <span className="muted">{listing.category}</span>
            <span className="muted">Condition: {listing.condition?.replace("_", " ")}</span>
          </div>
          <div style={{ fontSize: "1.25rem", fontWeight: 700, color: "var(--primary)" }}>
            {listing.type === "sale"
              ? `₹${listing.price}`
              : listing.type === "donation"
              ? "Free (Donation)"
              : `Exchange for: ${listing.wantedItem}`}
          </div>
        </div>

        <h1 style={{ margin: 0 }}>{listing.title}</h1>
        <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{listing.description}</p>
        <div className="muted">
          Posted by <strong>{listing.owner?.name}</strong>
          {listing.owner?.department ? ` (${listing.owner.department})` : ""}
        </div>

        {listing.images && listing.images.length > 0 && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
              gap: "0.75rem",
            }}
          >
            {listing.images.map((img) => (
              <div key={img._id} className="listing-thumb" style={{ borderRadius: 8 }}>
                <AuthImage listingId={listing._id} imageId={img._id} alt={listing.title} />
              </div>
            ))}
          </div>
        )}

        {isOwner && (
          <div style={{ borderTop: "1px solid var(--border)", paddingTop: "1rem" }}>
            <div className="row-gap">
              {listing.status === "available" && (
                <>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setEditing((v) => !v)}
                  >
                    {editing ? "Cancel Edit" : "Edit Listing"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={handleDelete}
                  >
                    Delete Listing
                  </button>
                </>
              )}
              {listing.status !== "transferred" && listing.status !== "hidden" && (
                <label className="btn btn-secondary btn-sm" style={{ cursor: "pointer" }}>
                  Add Images
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    hidden
                    onChange={handleUploadMore}
                  />
                </label>
              )}
            </div>

            {editing && (
              <form className="form-grid" style={{ marginTop: "1rem" }} onSubmit={handleUpdate}>
                <div className="field">
                  <label>Title</label>
                  <input
                    className="input"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label>Description</label>
                  <textarea
                    className="textarea"
                    rows={3}
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    required
                  />
                </div>
                {listing.type === "sale" && (
                  <div className="field">
                    <label>Price (INR)</label>
                    <input
                      type="number"
                      min={1}
                      className="input"
                      value={editPrice}
                      onChange={(e) => setEditPrice(e.target.value)}
                      required
                    />
                  </div>
                )}
                <button type="submit" className="btn btn-primary btn-sm">
                  Save Changes
                </button>
              </form>
            )}
          </div>
        )}

        {!isOwner && listing.status === "available" && (
          <form
            className="form-grid"
            style={{ borderTop: "1px solid var(--border)", paddingTop: "1rem" }}
            onSubmit={handleRequestSubmit}
          >
            <h3 style={{ margin: 0 }}>Request this item</h3>
            {listing.type === "exchange" && (
              <div className="field">
                <label htmlFor="offered">Select your available item to offer</label>
                <select
                  id="offered"
                  className="select"
                  value={offeredListing}
                  onChange={(e) => setOfferedListing(e.target.value)}
                  required
                >
                  <option value="">Choose an item...</option>
                  {myAvailableListings.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="field">
              <label htmlFor="req-msg">Message to owner</label>
              <input
                id="req-msg"
                className="input"
                value={requestMsg}
                onChange={(e) => setRequestMsg(e.target.value)}
                placeholder="e.g. Can meet near the library after 4 PM"
              />
            </div>
            <div>
              <button type="submit" className="btn btn-primary">
                Send Request
              </button>
            </div>
          </form>
        )}

        {!isOwner && user?.role === "student" && (
          <div style={{ borderTop: "1px solid var(--border)", paddingTop: "1rem" }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowReport((v) => !v)}
            >
              {showReport ? "Close Report" : "Report Listing"}
            </button>
            {showReport && (
              <form className="form-grid" style={{ marginTop: "0.75rem" }} onSubmit={handleReportSubmit}>
                <div className="field">
                  <label>Reason</label>
                  <input
                    className="input"
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    placeholder="e.g. Prohibited or misleading item"
                    required
                    minLength={3}
                  />
                </div>
                <div className="field">
                  <label>Details (optional)</label>
                  <textarea
                    className="textarea"
                    rows={2}
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn btn-danger btn-sm">
                  Submit Report
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "../api/client";

const CATEGORIES = ["books", "electronics", "furniture", "accessories", "stationery", "other"];
const CONDITIONS = ["new", "like_new", "good", "fair", "poor"];

export default function CreateListingPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "books",
    condition: "good",
    type: "sale",
    price: "",
    wantedItem: "",
  });
  const [files, setFiles] = useState([]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category,
        condition: form.condition,
        type: form.type,
        price: form.type === "sale" ? Number(form.price) : 0,
      };
      if (form.type === "exchange") {
        payload.wantedItem = form.wantedItem.trim();
      }

      const created = await apiRequest("/api/listings", {
        method: "POST",
        body: payload,
      });

      const listingId = created.data.listing._id;

      if (files.length > 0) {
        const fd = new FormData();
        for (const file of files) {
          fd.append("images", file);
        }
        await apiRequest(`/api/listings/${listingId}/images`, {
          method: "POST",
          body: fd,
          isFormData: true,
        });
      }

      navigate(`/listings/${listingId}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container">
      <div className="card" style={{ maxWidth: 680, margin: "0 auto" }}>
        <h1 style={{ marginTop: 0 }}>Post a New Listing</h1>
        {error && <div className="alert alert-error">{error}</div>}

        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="title">Title</label>
            <input
              id="title"
              className="input"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              minLength={3}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="description">Description</label>
            <textarea
              id="description"
              className="textarea"
              rows={4}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              minLength={5}
              required
            />
          </div>

          <div className="form-row">
            <div className="field">
              <label htmlFor="category">Category</label>
              <select
                id="category"
                className="select"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="condition">Condition</label>
              <select
                id="condition"
                className="select"
                value={form.condition}
                onChange={(e) => setForm({ ...form, condition: e.target.value })}
              >
                {CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {c.replace("_", " ")}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="type">Listing Type</label>
              <select
                id="type"
                className="select"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
              >
                <option value="sale">Sale</option>
                <option value="exchange">Exchange</option>
                <option value="donation">Donation</option>
              </select>
            </div>
          </div>

          {form.type === "sale" && (
            <div className="field">
              <label htmlFor="price">Price (INR)</label>
              <input
                id="price"
                type="number"
                min={1}
                step="any"
                className="input"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                required
              />
            </div>
          )}

          {form.type === "exchange" && (
            <div className="field">
              <label htmlFor="wantedItem">Wanted Item</label>
              <input
                id="wantedItem"
                className="input"
                value={form.wantedItem}
                onChange={(e) => setForm({ ...form, wantedItem: e.target.value })}
                placeholder="e.g. Scientific Calculator or Engineering Drawing Kit"
                required
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="images">Images (JPEG, PNG, WebP — max 5 files, 5MB each)</label>
            <input
              id="images"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(e) => setFiles(Array.from(e.target.files || []))}
            />
          </div>

          <div className="row-gap">
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Publishing..." : "Publish Listing"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

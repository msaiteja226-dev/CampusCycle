import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search, PlusCircle } from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import AuthImage from "../components/AuthImage";

const CATEGORIES = ["books", "electronics", "furniture", "accessories", "stationery", "other"];
const TYPES = ["sale", "exchange", "donation"];
const CONDITIONS = ["new", "like_new", "good", "fair", "poor"];

export default function BrowseListingsPage() {
  const { user } = useAuth();
  const [listings, setListings] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [filters, setFilters] = useState({
    search: "",
    category: "",
    type: "",
    condition: "",
    sort: "newest",
    page: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadListings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      params.set("page", String(filters.page));
      params.set("limit", "12");
      params.set("sort", filters.sort);
      if (filters.search.trim()) params.set("search", filters.search.trim());
      if (filters.category) params.set("category", filters.category);
      if (filters.type) params.set("type", filters.type);
      if (filters.condition) params.set("condition", filters.condition);

      const res = await apiRequest(`/api/listings?${params.toString()}`);
      setListings(res.data.listings);
      setPagination(res.data.pagination);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadListings();
  }, [loadListings]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setFilters((prev) => ({ ...prev, page: 1 }));
  };

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <h1>Campus Marketplace</h1>
          <p className="muted" style={{ margin: 0 }}>
            Browse available textbooks, electronics, hostel furniture, and more.
          </p>
        </div>
        {user?.role === "student" && (
          <Link to="/listings/new" className="btn btn-primary">
            <PlusCircle size={17} />
            Post Item
          </Link>
        )}
      </div>

      <form className="card form-grid" style={{ marginBottom: "1.25rem" }} onSubmit={handleSearchSubmit}>
        <div className="form-row">
          <div className="field">
            <label htmlFor="search">Search</label>
            <input
              id="search"
              className="input"
              placeholder="Title or description..."
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value, page: 1 })}
            />
          </div>

          <div className="field">
            <label htmlFor="category">Category</label>
            <select
              id="category"
              className="select"
              value={filters.category}
              onChange={(e) => setFilters({ ...filters, category: e.target.value, page: 1 })}
            >
              <option value="">All Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="type">Type</label>
            <select
              id="type"
              className="select"
              value={filters.type}
              onChange={(e) => setFilters({ ...filters, type: e.target.value, page: 1 })}
            >
              <option value="">All Types</option>
              {TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="condition">Condition</label>
            <select
              id="condition"
              className="select"
              value={filters.condition}
              onChange={(e) => setFilters({ ...filters, condition: e.target.value, page: 1 })}
            >
              <option value="">Any Condition</option>
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {c.replace("_", " ")}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="sort">Sort By</label>
            <select
              id="sort"
              className="select"
              value={filters.sort}
              onChange={(e) => setFilters({ ...filters, sort: e.target.value, page: 1 })}
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="title_asc">Title: A–Z</option>
            </select>
          </div>
        </div>
        <div className="row-gap">
          <button type="submit" className="btn btn-primary btn-sm">
            <Search size={15} />
            Apply Filters
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() =>
              setFilters({
                search: "",
                category: "",
                type: "",
                condition: "",
                sort: "newest",
                page: 1,
              })
            }
          >
            Reset
          </button>
          <span className="muted">{pagination.total} item(s) available</span>
        </div>
      </form>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="card">Loading listings...</div>
      ) : listings.length === 0 ? (
        <div className="card">No available listings match your filters.</div>
      ) : (
        <div className="grid-listings">
          {listings.map((item) => (
            <Link
              key={item._id}
              to={`/listings/${item._id}`}
              className="listing-card"
              style={{ color: "inherit", textDecoration: "none" }}
            >
              <div className="listing-thumb">
                {item.images && item.images.length > 0 ? (
                  <AuthImage
                    listingId={item._id}
                    imageId={item.images[0]._id}
                    alt={item.title}
                  />
                ) : (
                  <span>No image</span>
                )}
              </div>
              <div className="listing-body">
                <div className="row-gap" style={{ justifyContent: "space-between" }}>
                  <span className={`badge badge-${item.type}`}>{item.type}</span>
                  <span className="muted">{item.category}</span>
                </div>
                <strong style={{ fontSize: "1.05rem" }}>{item.title}</strong>
                <div style={{ fontWeight: 700, color: "var(--primary)" }}>
                  {item.type === "sale"
                    ? `₹${item.price}`
                    : item.type === "donation"
                    ? "Free (Donation)"
                    : `Exchange: ${item.wantedItem}`}
                </div>
                <div className="muted" style={{ marginTop: "auto" }}>
                  {item.owner?.name || "Student"}{" "}
                  {item.owner?.department ? `· ${item.owner.department}` : ""}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="row-gap" style={{ justifyContent: "center", marginTop: "1.5rem" }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={pagination.page <= 1}
            onClick={() => setFilters((p) => ({ ...p, page: p.page - 1 }))}
          >
            Previous
          </button>
          <span className="muted">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={pagination.page >= pagination.totalPages}
            onClick={() => setFilters((p) => ({ ...p, page: p.page + 1 }))}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}

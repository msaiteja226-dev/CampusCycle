import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { apiRequest, fetchAuthenticatedBlob } from "../api/client";

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/api/transactions?limit=50")
      .then((res) => setTransactions(res.data.transactions))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const handleExportCsv = async () => {
    setError("");
    try {
      const blob = await fetchAuthenticatedBlob("/api/transactions/export");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "campuscycle-transactions.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <h1>Transaction History</h1>
          <p className="muted" style={{ margin: 0 }}>
            Completed handovers and downloadable CSV records.
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={handleExportCsv}>
          <Download size={16} />
          Export CSV
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        {loading ? (
          <div>Loading transactions...</div>
        ) : transactions.length === 0 ? (
          <div>No completed transactions yet.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Listing</th>
                  <th>Type</th>
                  <th>Price</th>
                  <th>Participants</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr key={tx._id}>
                    <td>{new Date(tx.completedAt).toLocaleString()}</td>
                    <td>
                      {tx.listing?.title || "Item"}
                      {tx.offeredListing ? ` ↔ ${tx.offeredListing.title}` : ""}
                    </td>
                    <td>
                      <span className={`badge badge-${tx.type}`}>{tx.type}</span>
                    </td>
                    <td>{tx.type === "sale" ? `₹${tx.agreedPrice}` : "—"}</td>
                    <td>
                      {Array.isArray(tx.participants)
                        ? tx.participants.map((p) => p.name).join(", ")
                        : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import api from "../api/client";

const toList = (data) => {
  if (Array.isArray(data)) return data;
  if (data?.items && Array.isArray(data.items)) return data.items;
  if (data && typeof data === "object") {
    const found = Object.values(data).find(Array.isArray);
    if (found) return found;
  }
  return [];
};

function Inventory() {
  const [products, setProducts] = useState([]);
  const [lowStock, setLowStock] = useState([]);
  const [adjustments, setAdjustments] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadInventory = async () => {
    setLoading(true);
    setError("");
    try {
      const [prodRes, lowRes] = await Promise.all([
        api.get("/products/", { params: { limit: 100 } }),
        api.get("/inventory/low-stock"),
      ]);
      setProducts(toList(prodRes.data));
      setLowStock(toList(lowRes.data));
    } catch (err) {
      console.error("Inventory load error:", err);
      setError("Could not load inventory status");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInventory();
  }, []);

  const handleAdjustChange = (id, value) => {
    setAdjustments({ ...adjustments, [id]: value });
  };

  const updateStock = async (product, deltaOverride) => {
    setError("");
    setMessage("");

    const delta = deltaOverride !== undefined ? deltaOverride : Number(adjustments[product.id]);

    if (isNaN(delta) || delta === 0) {
      setError("Please enter a valid non-zero number to adjust stock.");
      return;
    }

    try {
      // Backend expects {"quantity": int} in the request body (StockUpdate schema)
      await api.put(`/inventory/update-stock/${product.id}`, {
        quantity: delta,
      });

      setAdjustments({ ...adjustments, [product.id]: "" });
      setMessage(
        `Successfully updated stock for "${product.name}" (${delta > 0 ? `+${delta}` : delta}).`
      );
      loadInventory();
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(
        typeof detail === "string" ? detail : "Could not update stock level"
      );
    }
  };

  return (
    <div className="inventory-page">
      <div className="page-header">
        <div>
          <h1>Inventory & Stock Control</h1>
          <p className="page-subtitle">Track stock levels, monitor low stock alerts, and adjust inventory quantities</p>
        </div>
        <button className="btn-secondary" onClick={loadInventory}>
          🔄 Refresh Stock
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      {/* Low Stock Banner Section */}
      <div className="low-stock-banner-card">
        <div className="banner-header">
          <span className="banner-icon">⚠️</span>
          <div>
            <h3>Low Stock Alerts ({lowStock.length})</h3>
            <p className="text-small text-muted">
              Products with stock falling below their configured alert threshold
            </p>
          </div>
        </div>

        {lowStock.length === 0 ? (
          <div className="banner-success">
            ✅ All products are well stocked above their minimum thresholds!
          </div>
        ) : (
          <div className="low-stock-grid">
            {lowStock.map((p) => (
              <div key={p.id} className="low-stock-item">
                <div className="item-main">
                  <strong>{p.name}</strong>
                  <span className="badge badge-danger">
                    Only {p.stock} remaining
                  </span>
                </div>
                <div className="item-sub">
                  Alert threshold: {p.low_stock_threshold || 5} units
                </div>
                <div className="quick-restock-actions">
                  <button
                    className="btn-sm btn-primary"
                    onClick={() => updateStock(p, 10)}
                  >
                    +10 Restock
                  </button>
                  <button
                    className="btn-sm btn-outline"
                    onClick={() => updateStock(p, 25)}
                  >
                    +25 Restock
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* All Products Stock Table */}
      <h2 className="section-title">All Products Stock Level</h2>
      {loading ? (
        <div className="page-loading">
          <div className="spinner"></div>
          <p>Loading stock levels...</p>
        </div>
      ) : products.length === 0 ? (
        <div className="empty-card">
          <p>No products available to adjust.</p>
        </div>
      ) : (
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Product Name</th>
                <th>Current Stock</th>
                <th>Alert Threshold</th>
                <th>Status</th>
                <th>Stock Adjustment (+ / -)</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const isLow = p.stock <= (p.low_stock_threshold || 5);
                return (
                  <tr key={p.id}>
                    <td>#{p.id}</td>
                    <td>
                      <strong>{p.name}</strong>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          isLow ? "badge-danger" : "badge-success"
                        }`}
                      >
                        {p.stock} units
                      </span>
                    </td>
                    <td>{p.low_stock_threshold || 5} units</td>
                    <td>
                      {isLow ? (
                        <span className="text-danger text-bold">⚠️ LOW STOCK</span>
                      ) : (
                        <span className="text-success">OK</span>
                      )}
                    </td>
                    <td>
                      <div className="stock-adjust-form">
                        <input
                          type="number"
                          placeholder="e.g. +10 or -5"
                          value={adjustments[p.id] ?? ""}
                          onChange={(e) => handleAdjustChange(p.id, e.target.value)}
                          className="input-sm"
                        />
                        <button
                          type="button"
                          className="btn-sm btn-primary"
                          onClick={() => updateStock(p)}
                        >
                          Update
                        </button>
                        <button
                          type="button"
                          className="btn-sm btn-outline"
                          onClick={() => updateStock(p, 10)}
                          title="Quick restock +10"
                        >
                          +10
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default Inventory;

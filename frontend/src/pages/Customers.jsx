import { useEffect, useState } from "react";
import api from "../api/client";
import { exportToCSV } from "../utils/exportCsv";

const toList = (data) => {
  if (Array.isArray(data)) return data;
  if (data?.items && Array.isArray(data.items)) return data.items;
  if (data && typeof data === "object") {
    const found = Object.values(data).find(Array.isArray);
    if (found) return found;
  }
  return [];
};

const emptyForm = {
  name: "",
  email: "",
  phone: "",
  address: "",
  notes: "",
  tags: "",
};

function Customers() {
  const [customers, setCustomers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Customer Orders / LTV modal state
  const [historyCustomer, setHistoryCustomer] = useState(null);

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [custRes, orderRes] = await Promise.all([
        api.get("/customers/", {
          params: { search: search.trim() || undefined, limit: 100 },
        }),
        api.get("/orders/", { params: { limit: 100 } }),
      ]);
      setCustomers(toList(custRes.data));
      setOrders(toList(orderRes.data));
    } catch (err) {
      console.error("Customers error:", err);
      setError("Could not load customer records");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadData();
  };

  const handleInputChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const openAddModal = () => {
    setEditingCustomer(null);
    setForm(emptyForm);
    setError("");
    setSuccess("");
    setShowModal(true);
  };

  const openEditModal = (c) => {
    setEditingCustomer(c);
    setForm({
      name: c.name || "",
      email: c.email || "",
      phone: c.phone || "",
      address: c.address || "",
      notes: c.notes || "",
      tags: c.tags || "",
    });
    setError("");
    setSuccess("");
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingCustomer(null);
    setForm(emptyForm);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    const payload = {
      name: form.name.trim(),
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      address: form.address.trim() || null,
      notes: form.notes.trim() || null,
      tags: form.tags.trim() || null,
    };

    try {
      if (editingCustomer) {
        await api.put(`/customers/${editingCustomer.id}`, payload);
        setSuccess(`Customer "${payload.name}" updated successfully.`);
      } else {
        await api.post("/customers/", payload);
        setSuccess(`Customer "${payload.name}" created successfully.`);
      }
      closeModal();
      loadData();
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(
        typeof detail === "string" ? detail : "Failed to save customer data."
      );
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete customer "${name}"?`)) return;
    setError("");
    setSuccess("");
    try {
      await api.delete(`/customers/${id}`);
      setSuccess(`Customer "${name}" deleted.`);
      loadData();
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(typeof detail === "string" ? detail : "Could not delete customer");
    }
  };

  // LTV & Order History computation
  const getCustomerOrders = (customerId) => {
    return orders.filter((o) => o.customer_id === customerId);
  };

  const getCustomerLTV = (customerId) => {
    const custOrders = getCustomerOrders(customerId);
    const totalSpent = custOrders.reduce((sum, o) => sum + (o.total || 0), 0);
    const count = custOrders.length;
    const avg = count > 0 ? totalSpent / count : 0;
    return { count, totalSpent, avg };
  };

  // CSV Export for Customers
  const handleExportCSV = () => {
    exportToCSV(customers, "shopmanager_customers", [
      { label: "Customer ID", key: "id" },
      { label: "Name", key: "name" },
      { label: "Email", key: (c) => c.email || "" },
      { label: "Phone", key: (c) => c.phone || "" },
      { label: "Tags", key: (c) => c.tags || "" },
      { label: "Address", key: (c) => c.address || "" },
      { label: "Internal Notes", key: (c) => c.notes || "" },
      {
        label: "Total Orders",
        key: (c) => getCustomerLTV(c.id).count,
      },
      {
        label: "Total Spent (NGN)",
        key: (c) => getCustomerLTV(c.id).totalSpent,
      },
    ]);
  };

  return (
    <div className="customers-page">
      <div className="page-header">
        <div>
          <h1>Customer Management</h1>
          <p className="page-subtitle">Track buyers, contact details, tags and customer notes</p>
        </div>
        <div className="header-actions-group">
          <button className="btn-secondary" onClick={handleExportCSV}>
            📥 Export CSV
          </button>
          <button className="btn-primary" onClick={openAddModal}>
            ➕ Add Customer
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {/* Filter and Search Bar */}
      <div className="filter-bar">
        <form onSubmit={handleSearchSubmit} className="search-form">
          <input
            type="text"
            placeholder="Search customer by name, email or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button type="submit" className="btn-secondary">
            Search
          </button>
          {search && (
            <button
              type="button"
              className="btn-outline"
              onClick={() => {
                setSearch("");
                loadData();
              }}
            >
              Clear
            </button>
          )}
        </form>
      </div>

      {/* Customer List */}
      {loading ? (
        <div className="page-loading">
          <div className="spinner"></div>
          <p>Loading customers...</p>
        </div>
      ) : customers.length === 0 ? (
        <div className="empty-card">
          <p>No customers found.</p>
          <button className="btn-primary" onClick={openAddModal}>
            Add First Customer
          </button>
        </div>
      ) : (
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Contact</th>
                <th>Lifetime Spend (LTV)</th>
                <th>Tags</th>
                <th>Address & Notes</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => {
                const ltv = getCustomerLTV(c.id);
                return (
                  <tr key={c.id}>
                    <td>#{c.id}</td>
                    <td>
                      <button
                        className="link-btn"
                        onClick={() => setHistoryCustomer(c)}
                        title="View Purchase History"
                      >
                        <strong>{c.name}</strong>
                      </button>
                    </td>
                    <td>
                      <div>{c.email || <span className="text-muted">—</span>}</div>
                      <div className="text-small text-muted">{c.phone || ""}</div>
                    </td>
                    <td>
                      <div>
                        <strong>₦{Number(ltv.totalSpent).toLocaleString()}</strong>
                      </div>
                      <button
                        className="btn-link-sm"
                        onClick={() => setHistoryCustomer(c)}
                      >
                        🛍️ {ltv.count} {ltv.count === 1 ? "order" : "orders"}
                      </button>
                    </td>
                    <td>
                      {c.tags ? (
                        <span className="badge badge-accent">{c.tags}</span>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    <td>
                      {c.address && <div className="text-small">{c.address}</div>}
                      {c.notes && (
                        <div className="text-small text-muted italic">
                          "{c.notes}"
                        </div>
                      )}
                      {!c.address && !c.notes && (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    <td>
                      <div className="action-buttons">
                        <button
                          className="btn-sm btn-secondary"
                          onClick={() => setHistoryCustomer(c)}
                          title="View order history"
                        >
                          📜 Orders
                        </button>
                        <button
                          className="btn-sm btn-edit"
                          onClick={() => openEditModal(c)}
                        >
                          ✏️ Edit
                        </button>
                        <button
                          className="btn-sm btn-delete"
                          onClick={() => handleDelete(c.id, c.name)}
                          title="Delete customer"
                        >
                          🗑️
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

      {/* Add / Edit Customer Modal */}
      {showModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h2>{editingCustomer ? "Edit Customer" : "Add New Customer"}</h2>
              <button className="modal-close" onClick={closeModal}>
                ✕
              </button>
            </div>
            <form onSubmit={handleSubmit} className="modal-form">
              <div className="form-group">
                <label>Full Name *</label>
                <input
                  name="name"
                  value={form.name}
                  onChange={handleInputChange}
                  placeholder="e.g. Jane Doe"
                  required
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Email Address</label>
                  <input
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleInputChange}
                    placeholder="jane@example.com"
                  />
                </div>
                <div className="form-group">
                  <label>Phone Number</label>
                  <input
                    name="phone"
                    value={form.phone}
                    onChange={handleInputChange}
                    placeholder="+234..."
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Delivery / Billing Address</label>
                <input
                  name="address"
                  value={form.address}
                  onChange={handleInputChange}
                  placeholder="Street, City, Postal Code"
                />
              </div>

              <div className="form-group">
                <label>Customer Tags</label>
                <input
                  name="tags"
                  value={form.tags}
                  onChange={handleInputChange}
                  placeholder="e.g. VIP, Wholesale, Regular"
                />
              </div>

              <div className="form-group">
                <label>Internal Notes</label>
                <textarea
                  name="notes"
                  rows="3"
                  value={form.notes}
                  onChange={handleInputChange}
                  placeholder="Preferences, special instructions, etc."
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={closeModal}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  {editingCustomer ? "Save Changes" : "Create Customer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Customer Purchase History Modal */}
      {historyCustomer && (
        <div className="modal-backdrop">
          <div className="modal-card modal-lg">
            <div className="modal-header">
              <div>
                <h2>Order History — {historyCustomer.name}</h2>
                <span className="text-small text-muted">
                  {historyCustomer.email || "No email"} | {historyCustomer.phone || "No phone"}
                </span>
              </div>
              <button
                className="modal-close"
                onClick={() => setHistoryCustomer(null)}
              >
                ✕
              </button>
            </div>

            <div className="modal-body">
              {/* LTV Metric Cards */}
              {(() => {
                const ltv = getCustomerLTV(historyCustomer.id);
                return (
                  <div className="ltv-stats-grid">
                    <div className="ltv-stat-card">
                      <span className="ltv-label">Total Spend</span>
                      <strong className="ltv-value">
                        ₦{Number(ltv.totalSpent).toLocaleString()}
                      </strong>
                    </div>
                    <div className="ltv-stat-card">
                      <span className="ltv-label">Total Orders</span>
                      <strong className="ltv-value">{ltv.count}</strong>
                    </div>
                    <div className="ltv-stat-card">
                      <span className="ltv-label">Avg Order Value</span>
                      <strong className="ltv-value">
                        ₦{Number(Math.round(ltv.avg)).toLocaleString()}
                      </strong>
                    </div>
                  </div>
                );
              })()}

              <h3 className="section-title">Order History</h3>
              {getCustomerOrders(historyCustomer.id).length === 0 ? (
                <p className="text-muted">No orders recorded for this customer yet.</p>
              ) : (
                <table className="mini-table">
                  <thead>
                    <tr>
                      <th>Order #</th>
                      <th>Date</th>
                      <th>Items</th>
                      <th>Total</th>
                      <th>Payment</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {getCustomerOrders(historyCustomer.id).map((o) => (
                      <tr key={o.id}>
                        <td>
                          <strong>#{o.id}</strong>
                        </td>
                        <td>
                          {o.created_at
                            ? new Date(o.created_at).toLocaleDateString()
                            : "—"}
                        </td>
                        <td>{(o.items || []).length} items</td>
                        <td>
                          <strong>₦{Number(o.total ?? 0).toLocaleString()}</strong>
                        </td>
                        <td>
                          <span className={`badge badge-${o.payment_status}`}>
                            {o.payment_status}
                          </span>
                        </td>
                        <td>
                          <span className="badge badge-category">
                            {o.order_status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setHistoryCustomer(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Customers;

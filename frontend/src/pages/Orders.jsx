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

function Orders() {
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Order creation state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [selectedProduct, setSelectedProduct] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [cartItems, setCartItems] = useState([]);
  const [paymentStatus, setPaymentStatus] = useState("pending");

  // Barcode / SKU scanner state
  const [scannerQuery, setScannerQuery] = useState("");
  const [scannerFeedback, setScannerFeedback] = useState("");

  // Order Details / Receipt view modal state
  const [selectedOrder, setSelectedOrder] = useState(null);

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [orderRes, custRes, prodRes] = await Promise.all([
        api.get("/orders/", { params: { limit: 100 } }),
        api.get("/customers/", { params: { limit: 100 } }),
        api.get("/products/", { params: { limit: 100 } }),
      ]);
      setOrders(toList(orderRes.data));
      setCustomers(toList(custRes.data));
      setProducts(toList(prodRes.data));
    } catch (err) {
      console.error("Orders load error:", err);
      setError("Could not load orders or catalog data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const getProductName = (id) => {
    const prod = products.find((p) => p.id === id);
    return prod ? prod.name : `Product #${id}`;
  };

  const getCustomer = (id) => {
    return customers.find((c) => c.id === id);
  };

  const getCustomerName = (id) => {
    if (!id) return "Walk-in Customer";
    const cust = getCustomer(id);
    return cust ? cust.name : `Customer #${id}`;
  };

  const addToCartById = (prodId, qty = 1) => {
    const prod = products.find((p) => p.id === prodId);
    if (!prod) {
      setError(`Product #${prodId} not found in catalog.`);
      return false;
    }

    if (qty > prod.stock) {
      setError(`Cannot add ${qty} units. Only ${prod.stock} in stock!`);
      return false;
    }

    const existingIndex = cartItems.findIndex((item) => item.product_id === prodId);
    if (existingIndex >= 0) {
      const newQty = cartItems[existingIndex].quantity + qty;
      if (newQty > prod.stock) {
        setError(`Cannot exceed total stock of ${prod.stock} units!`);
        return false;
      }
      const updated = [...cartItems];
      updated[existingIndex].quantity = newQty;
      setCartItems(updated);
    } else {
      setCartItems([...cartItems, { product_id: prodId, quantity: qty }]);
    }
    setError("");
    return true;
  };

  const addToCart = () => {
    if (!selectedProduct) return;
    addToCartById(Number(selectedProduct), Number(quantity));
    setSelectedProduct("");
    setQuantity(1);
  };

  // Barcode / SKU quick scan handler (triggers on Enter key)
  const handleScannerSubmit = (e) => {
    e.preventDefault();
    const query = scannerQuery.trim().toLowerCase();
    if (!query) return;

    // Check by exact ID or match by name / SKU
    let matched = products.find(
      (p) => String(p.id) === query || p.name.toLowerCase().includes(query)
    );

    if (matched) {
      const success = addToCartById(matched.id, 1);
      if (success) {
        setScannerFeedback(`⚡ Scanned: ${matched.name} (+1 added)`);
        setTimeout(() => setScannerFeedback(""), 3000);
      }
    } else {
      setScannerFeedback(`❌ No product matches: "${scannerQuery}"`);
      setTimeout(() => setScannerFeedback(""), 3000);
    }
    setScannerQuery("");
  };

  const removeFromCart = (prodId) => {
    setCartItems(cartItems.filter((item) => item.product_id !== prodId));
  };

  const calculateCartTotal = () => {
    return cartItems.reduce((acc, item) => {
      const prod = products.find((p) => p.id === item.product_id);
      return acc + (prod ? prod.price * item.quantity : 0);
    }, 0);
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (cartItems.length === 0) {
      setError("Please add at least one item to the order.");
      return;
    }

    setError("");
    setSuccess("");

    try {
      await api.post("/orders/", {
        customer_id: customerId ? Number(customerId) : null,
        items: cartItems,
        payment_status: paymentStatus,
      });

      setSuccess("Order placed successfully!");
      setCartItems([]);
      setCustomerId("");
      setPaymentStatus("pending");
      setShowCreateModal(false);
      loadData();
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(
        typeof detail === "string" ? detail : "Could not complete order."
      );
    }
  };

  const updateOrderStatus = async (orderId, field, value) => {
    setError("");
    setSuccess("");
    try {
      await api.put(`/orders/${orderId}`, { [field]: value });
      setSuccess(`Order #${orderId} ${field.replace("_", " ")} updated to ${value}`);
      const res = await api.get("/orders/", { params: { limit: 100 } });
      setOrders(toList(res.data));
      if (selectedOrder && selectedOrder.id === orderId) {
        setSelectedOrder({ ...selectedOrder, [field]: value });
      }
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(typeof detail === "string" ? detail : "Failed to update status");
    }
  };

  const handleDeleteOrder = async (orderId) => {
    if (!window.confirm(`Are you sure you want to delete Order #${orderId}?`)) return;
    setError("");
    try {
      await api.delete(`/orders/${orderId}`);
      setSuccess(`Order #${orderId} deleted successfully.`);
      if (selectedOrder && selectedOrder.id === orderId) {
        setSelectedOrder(null);
      }
      loadData();
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(typeof detail === "string" ? detail : "Could not delete order");
    }
  };

  // CSV Export for Orders
  const handleExportCSV = () => {
    exportToCSV(orders, "shopmanager_orders", [
      { label: "Order ID", key: "id" },
      { label: "Customer", key: (o) => getCustomerName(o.customer_id) },
      { label: "Items Count", key: (o) => (o.items || []).length },
      { label: "Total (NGN)", key: "total" },
      { label: "Payment Status", key: "payment_status" },
      { label: "Order Status", key: "order_status" },
      {
        label: "Date Created",
        key: (o) => (o.created_at ? new Date(o.created_at).toLocaleString() : ""),
      },
    ]);
  };

  const handlePrintReceipt = () => {
    window.print();
  };

  return (
    <div className="orders-page">
      <div className="page-header">
        <div>
          <h1>Orders Management</h1>
          <p className="page-subtitle">Track, filter, update statuses and process new sales</p>
        </div>
        <div className="header-actions-group">
          <button className="btn-secondary" onClick={handleExportCSV}>
            📥 Export CSV
          </button>
          <button
            className="btn-primary"
            onClick={() => {
              setShowCreateModal(true);
              setError("");
              setSuccess("");
            }}
          >
            ➕ New Order
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {/* Orders Table */}
      {loading ? (
        <div className="page-loading">
          <div className="spinner"></div>
          <p>Loading orders...</p>
        </div>
      ) : orders.length === 0 ? (
        <div className="empty-card">
          <p>No orders recorded yet.</p>
          <button className="btn-primary" onClick={() => setShowCreateModal(true)}>
            Create First Order
          </button>
        </div>
      ) : (
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Order #</th>
                <th>Customer</th>
                <th>Ordered Items</th>
                <th>Total</th>
                <th>Payment</th>
                <th>Order Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td>
                    <button
                      className="link-btn"
                      onClick={() => setSelectedOrder(o)}
                      title="View Order Details & Receipt"
                    >
                      <strong>#{o.id}</strong>
                    </button>
                  </td>
                  <td>{getCustomerName(o.customer_id)}</td>
                  <td>
                    <div className="order-items-list">
                      {(o.items || []).map((i, idx) => (
                        <div key={idx} className="order-item-chip">
                          <span className="item-name">{getProductName(i.product_id)}</span>
                          <span className="item-qty">×{i.quantity}</span>
                        </div>
                      ))}
                    </div>
                  </td>
                  <td>
                    <strong className="order-price">
                      ₦{Number(o.total ?? 0).toLocaleString()}
                    </strong>
                  </td>
                  <td>
                    <select
                      className={`status-select status-${o.payment_status}`}
                      value={o.payment_status}
                      onChange={(e) =>
                        updateOrderStatus(o.id, "payment_status", e.target.value)
                      }
                    >
                      <option value="pending">Pending</option>
                      <option value="paid">Paid</option>
                      <option value="failed">Failed</option>
                    </select>
                  </td>
                  <td>
                    <select
                      className={`status-select status-${o.order_status}`}
                      value={o.order_status}
                      onChange={(e) =>
                        updateOrderStatus(o.id, "order_status", e.target.value)
                      }
                    >
                      <option value="processing">Processing</option>
                      <option value="delivered">Delivered</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </td>
                  <td>
                    <div className="action-buttons">
                      <button
                        className="btn-sm btn-secondary"
                        onClick={() => setSelectedOrder(o)}
                        title="View Details & Print Receipt"
                      >
                        👁️ Receipt
                      </button>
                      <button
                        className="btn-sm btn-delete"
                        onClick={() => handleDeleteOrder(o.id)}
                        title="Delete order"
                      >
                        🗑️
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal to Create Order */}
      {showCreateModal && (
        <div className="modal-backdrop">
          <div className="modal-card modal-lg">
            <div className="modal-header">
              <h2>Point-of-Sale / Create New Order</h2>
              <button
                className="modal-close"
                onClick={() => setShowCreateModal(false)}
              >
                ✕
              </button>
            </div>

            <div className="modal-body">
              {error && <div className="alert alert-error">{error}</div>}

              {/* Barcode / SKU Quick Scanner Input */}
              <div className="scanner-container">
                <form onSubmit={handleScannerSubmit} className="scanner-form">
                  <div className="scanner-icon">⚡</div>
                  <input
                    type="text"
                    placeholder="Scan Barcode or type Product Name / ID & hit Enter..."
                    value={scannerQuery}
                    onChange={(e) => setScannerQuery(e.target.value)}
                    className="scanner-input"
                    autoFocus
                  />
                  <button type="submit" className="btn-secondary">
                    + Quick Add
                  </button>
                </form>
                {scannerFeedback && (
                  <div className="scanner-feedback-badge">{scannerFeedback}</div>
                )}
              </div>

              {/* Customer Selection */}
              <div className="form-group">
                <label>Customer Account</label>
                <select
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                >
                  <option value="">Walk-in Customer (Guest)</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.email ? `(${c.email})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              {/* Manual Product Selection */}
              <div className="order-builder-box">
                <h3>Or Select Product from Catalog</h3>
                <div className="order-builder-row">
                  <div className="form-group flex-2">
                    <select
                      value={selectedProduct}
                      onChange={(e) => setSelectedProduct(e.target.value)}
                    >
                      <option value="">-- Choose a Product --</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id} disabled={p.stock <= 0}>
                          {p.name} — ₦{Number(p.price).toLocaleString()} ({p.stock} in stock)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group flex-1">
                    <input
                      type="number"
                      min="1"
                      placeholder="Qty"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={addToCart}
                  >
                    Add
                  </button>
                </div>
              </div>

              {/* Cart Items List */}
              <div className="cart-review">
                <h3>Cart Contents ({cartItems.length} items)</h3>
                {cartItems.length === 0 ? (
                  <p className="text-muted">Cart is empty. Scan an item or pick from the list above.</p>
                ) : (
                  <div className="cart-table-wrapper">
                    <table className="mini-table">
                      <thead>
                        <tr>
                          <th>Item</th>
                          <th>Unit Price</th>
                          <th>Qty</th>
                          <th>Subtotal</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {cartItems.map((item) => {
                          const prod = products.find((p) => p.id === item.product_id);
                          const unitPrice = prod?.price || 0;
                          return (
                            <tr key={item.product_id}>
                              <td>{getProductName(item.product_id)}</td>
                              <td>₦{Number(unitPrice).toLocaleString()}</td>
                              <td>{item.quantity}</td>
                              <td>
                                ₦{Number(unitPrice * item.quantity).toLocaleString()}
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="btn-icon-danger"
                                  onClick={() => removeFromCart(item.product_id)}
                                >
                                  ✕
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="cart-total-banner">
                  <span>Grand Total:</span>
                  <strong className="cart-total-amount">
                    ₦{Number(calculateCartTotal()).toLocaleString()}
                  </strong>
                </div>
              </div>

              {/* Payment Status */}
              <div className="form-group">
                <label>Initial Payment Status</label>
                <select
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value)}
                >
                  <option value="pending">Pending</option>
                  <option value="paid">Paid</option>
                  <option value="failed">Failed</option>
                </select>
              </div>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setShowCreateModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={handlePlaceOrder}
                disabled={cartItems.length === 0}
              >
                Place Order
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Order Details & Printable Receipt Modal */}
      {selectedOrder && (
        <div className="modal-backdrop">
          <div className="modal-card modal-lg printable-order-modal">
            <div className="modal-header no-print">
              <h2>Order #{selectedOrder.id} Details</h2>
              <button
                className="modal-close"
                onClick={() => setSelectedOrder(null)}
              >
                ✕
              </button>
            </div>

            <div className="modal-body receipt-container">
              {/* Receipt Header */}
              <div className="receipt-header">
                <h2>ShopManager Retail</h2>
                <p className="text-small text-muted">Official Sales Receipt / Tax Invoice</p>
                <div className="receipt-meta">
                  <div><strong>Order:</strong> #{selectedOrder.id}</div>
                  <div>
                    <strong>Date:</strong>{" "}
                    {selectedOrder.created_at
                      ? new Date(selectedOrder.created_at).toLocaleString()
                      : new Date().toLocaleDateString()}
                  </div>
                  <div>
                    <strong>Payment:</strong>{" "}
                    <span className={`badge badge-${selectedOrder.payment_status}`}>
                      {selectedOrder.payment_status.toUpperCase()}
                    </span>
                  </div>
                </div>
              </div>

              {/* Customer Box */}
              <div className="receipt-customer-box">
                <strong>Billed To:</strong>
                <div>{getCustomerName(selectedOrder.customer_id)}</div>
                {getCustomer(selectedOrder.customer_id)?.email && (
                  <div className="text-small text-muted">
                    {getCustomer(selectedOrder.customer_id).email}
                  </div>
                )}
                {getCustomer(selectedOrder.customer_id)?.phone && (
                  <div className="text-small text-muted">
                    {getCustomer(selectedOrder.customer_id).phone}
                  </div>
                )}
              </div>

              {/* Items Table */}
              <table className="receipt-items-table">
                <thead>
                  <tr>
                    <th>Item Description</th>
                    <th>Qty</th>
                    <th>Unit Price</th>
                    <th style={{ textAlign: "right" }}>Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedOrder.items || []).map((item, idx) => (
                    <tr key={idx}>
                      <td>{getProductName(item.product_id)}</td>
                      <td>{item.quantity}</td>
                      <td>₦{Number(item.price).toLocaleString()}</td>
                      <td style={{ textAlign: "right" }}>
                        ₦{Number(item.price * item.quantity).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Totals */}
              <div className="receipt-summary">
                <div className="receipt-summary-row total-row">
                  <span>Grand Total:</span>
                  <strong>₦{Number(selectedOrder.total ?? 0).toLocaleString()}</strong>
                </div>
              </div>

              <div className="receipt-footer">
                <p>Thank you for your business!</p>
                <p className="text-small text-muted">Powered by ShopManager Admin System</p>
              </div>
            </div>

            <div className="modal-actions no-print">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setSelectedOrder(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={handlePrintReceipt}
              >
                🖨️ Print Receipt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Orders;

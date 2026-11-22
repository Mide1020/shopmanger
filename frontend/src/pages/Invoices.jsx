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

function Invoices() {
  const [orders, setOrders] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [downloadingId, setDownloadingId] = useState(null);

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [orderRes, invoiceRes] = await Promise.all([
        api.get("/orders/", { params: { limit: 100 } }),
        api.get("/invoices/"),
      ]);
      setOrders(toList(orderRes.data));
      setInvoices(toList(invoiceRes.data));
    } catch (err) {
      console.error("Invoices error:", err);
      setError("Could not load invoices data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const getInvoiceForOrder = (orderId) => {
    return invoices.find((inv) => inv.order_id === orderId);
  };

  const handleCreateInvoice = async (orderId) => {
    setError("");
    setMessage("");
    try {
      await api.post(`/invoices/${orderId}`);
      setMessage(`Invoice created successfully for Order #${orderId}`);
      loadData();
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(
        typeof detail === "string" ? detail : "Could not create invoice"
      );
    }
  };

  const handleDownloadInvoice = async (invoice) => {
    setError("");
    setMessage("");
    setDownloadingId(invoice.id);

    try {
      const res = await api.get(`/invoices/${invoice.id}/download`, {
        responseType: "blob",
      });

      const url = window.URL.createObjectURL(
        new Blob([res.data], { type: "application/pdf" })
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `${invoice.invoice_number || `invoice_${invoice.id}`}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      setMessage(`Downloaded ${invoice.invoice_number}`);
    } catch (err) {
      console.error("PDF download error:", err);
      let errorMsg = "Could not download the invoice PDF";
      if (err.response?.data instanceof Blob) {
        try {
          const parsed = JSON.parse(await err.response.data.text());
          errorMsg = parsed.detail || parsed.message || errorMsg;
        } catch {
          // ignore parsing error
        }
      }
      setError(errorMsg);
    } finally {
      setDownloadingId(null);
    }
  };

  // CSV Export for Invoices
  const handleExportCSV = () => {
    const reportData = orders.map((o) => {
      const inv = getInvoiceForOrder(o.id);
      return {
        orderId: o.id,
        total: o.total,
        paymentStatus: o.payment_status,
        invoiceNumber: inv ? inv.invoice_number : "Not Generated",
        invoiceDate: inv?.created_at
          ? new Date(inv.created_at).toLocaleDateString()
          : "—",
      };
    });

    exportToCSV(reportData, "shopmanager_invoices", [
      { label: "Order ID", key: "orderId" },
      { label: "Total (NGN)", key: "total" },
      { label: "Payment Status", key: "paymentStatus" },
      { label: "Invoice Number", key: "invoiceNumber" },
      { label: "Invoice Date", key: "invoiceDate" },
    ]);
  };

  return (
    <div className="invoices-page">
      <div className="page-header">
        <div>
          <h1>Invoice Management</h1>
          <p className="page-subtitle">Generate official customer invoices and download printable PDF receipts</p>
        </div>
        <div className="header-actions-group">
          <button className="btn-secondary" onClick={handleExportCSV}>
            📥 Export CSV
          </button>
          <button className="btn-secondary" onClick={loadData}>
            🔄 Refresh Invoices
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      {/* Invoices & Orders Table */}
      {loading ? (
        <div className="page-loading">
          <div className="spinner"></div>
          <p>Loading invoices and orders...</p>
        </div>
      ) : orders.length === 0 ? (
        <div className="empty-card">
          <p>No orders available to generate invoices for.</p>
        </div>
      ) : (
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Order #</th>
                <th>Order Total</th>
                <th>Payment Status</th>
                <th>Invoice Number</th>
                <th>Invoice Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => {
                const inv = getInvoiceForOrder(o.id);
                return (
                  <tr key={o.id}>
                    <td>
                      <strong>#{o.id}</strong>
                    </td>
                    <td>
                      <strong>₦{Number(o.total ?? 0).toLocaleString()}</strong>
                    </td>
                    <td>
                      <span className={`badge badge-${o.payment_status}`}>
                        {o.payment_status}
                      </span>
                    </td>
                    <td>
                      {inv ? (
                        <span className="badge badge-accent">
                          {inv.invoice_number}
                        </span>
                      ) : (
                        <span className="text-muted">Not generated</span>
                      )}
                    </td>
                    <td>
                      {inv?.created_at ? (
                        new Date(inv.created_at).toLocaleDateString()
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    <td>
                      {inv ? (
                        <button
                          type="button"
                          className="btn-sm btn-primary"
                          disabled={downloadingId === inv.id}
                          onClick={() => handleDownloadInvoice(inv)}
                        >
                          {downloadingId === inv.id
                            ? "Downloading..."
                            : "📥 Download PDF"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn-sm btn-outline"
                          onClick={() => handleCreateInvoice(o.id)}
                        >
                          ➕ Generate Invoice
                        </button>
                      )}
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

export default Invoices;

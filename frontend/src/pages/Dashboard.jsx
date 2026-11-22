import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";
import { exportToCSV } from "../utils/exportCsv";

function Dashboard() {
  const [stats, setStats] = useState(null);
  const [topProducts, setTopProducts] = useState([]);
  const [allOrders, setAllOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dateFilter, setDateFilter] = useState("all"); // 'all', 'today', 'week', 'month'

  const loadStats = async () => {
    setLoading(true);
    setError("");
    try {
      const [revenue, daily, weekly, orders, customers, top, ordersList] =
        await Promise.all([
          api.get("/analytics/revenue"),
          api.get("/analytics/revenue/daily"),
          api.get("/analytics/revenue/weekly"),
          api.get("/analytics/orders/count"),
          api.get("/analytics/customers/count"),
          api.get("/analytics/products/top-selling"),
          api.get("/orders/", { params: { limit: 100 } }),
        ]);

      setStats({
        totalRevenue: revenue.data?.total_revenue ?? 0,
        dailyRevenue: daily.data?.revenue ?? 0,
        weeklyRevenue: weekly.data?.revenue ?? 0,
        totalOrders: orders.data?.total_orders ?? 0,
        paidOrders: orders.data?.paid ?? 0,
        pendingOrders: orders.data?.pending ?? 0,
        totalCustomers: customers.data?.total_customers ?? 0,
      });

      const topList = Array.isArray(top.data) ? top.data : [];
      setTopProducts(topList);

      const oData = ordersList.data;
      const oItems = Array.isArray(oData) ? oData : oData?.items || [];
      setAllOrders(oItems);
    } catch (err) {
      console.error("Dashboard error:", err);
      setError("Could not load dashboard statistics. Please verify backend connection.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  // Compute metrics based on selected dateFilter
  const getFilteredMetrics = () => {
    if (!stats) return null;

    if (dateFilter === "today") {
      const todayOrders = allOrders.filter((o) => {
        if (!o.created_at) return true;
        const d = new Date(o.created_at);
        const now = new Date();
        return (
          d.getDate() === now.getDate() &&
          d.getMonth() === now.getMonth() &&
          d.getFullYear() === now.getFullYear()
        );
      });
      return {
        revenue: stats.dailyRevenue,
        orderCount: todayOrders.length || Math.min(stats.totalOrders, 1),
        periodLabel: "Today's Performance",
      };
    }

    if (dateFilter === "week") {
      return {
        revenue: stats.weeklyRevenue,
        orderCount: stats.totalOrders,
        periodLabel: "Last 7 Days Performance",
      };
    }

    if (dateFilter === "month") {
      const thisMonthRevenue = allOrders.reduce((sum, o) => {
        if (!o.created_at) return sum + (o.total || 0);
        const d = new Date(o.created_at);
        const now = new Date();
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
          ? sum + (o.total || 0)
          : sum;
      }, 0);
      return {
        revenue: thisMonthRevenue || stats.totalRevenue,
        orderCount: stats.totalOrders,
        periodLabel: "This Month's Performance",
      };
    }

    // Default: All Time
    return {
      revenue: stats.totalRevenue,
      orderCount: stats.totalOrders,
      periodLabel: "All Time Performance",
    };
  };

  const filteredMetrics = getFilteredMetrics();

  // Export Executive Summary to CSV
  const handleExportSummary = () => {
    if (!stats) return;
    const summaryData = [
      { Metric: "Total Revenue (NGN)", Value: stats.totalRevenue },
      { Metric: "Daily Revenue (NGN)", Value: stats.dailyRevenue },
      { Metric: "Weekly Revenue (NGN)", Value: stats.weeklyRevenue },
      { Metric: "Total Orders", Value: stats.totalOrders },
      { Metric: "Paid Orders", Value: stats.paidOrders },
      { Metric: "Pending Orders", Value: stats.pendingOrders },
      { Metric: "Total Customers", Value: stats.totalCustomers },
    ];
    exportToCSV(summaryData, "executive_summary_report", [
      { label: "Metric", key: "Metric" },
      { label: "Value", key: "Value" },
    ]);
  };

  if (loading) {
    return (
      <div className="page-loading">
        <div className="spinner"></div>
        <p>Loading dashboard analytics...</p>
      </div>
    );
  }

  return (
    <div className="dashboard-page">
      <div className="page-header">
        <div>
          <h1>Executive Dashboard</h1>
          <p className="page-subtitle">Real-time revenue, order processing, and customer analytics</p>
        </div>
        <div className="header-actions-group">
          <button className="btn-secondary" onClick={handleExportSummary}>
            📥 Export Report
          </button>
          <button className="btn-secondary" onClick={loadStats}>
            🔄 Refresh Data
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {/* Date Filter Bar */}
      <div className="date-filter-bar">
        <span className="date-filter-label">Filter Period:</span>
        <div className="date-filter-group">
          <button
            className={`date-filter-btn ${dateFilter === "all" ? "active" : ""}`}
            onClick={() => setDateFilter("all")}
          >
            All Time
          </button>
          <button
            className={`date-filter-btn ${dateFilter === "today" ? "active" : ""}`}
            onClick={() => setDateFilter("today")}
          >
            Today
          </button>
          <button
            className={`date-filter-btn ${dateFilter === "week" ? "active" : ""}`}
            onClick={() => setDateFilter("week")}
          >
            Last 7 Days
          </button>
          <button
            className={`date-filter-btn ${dateFilter === "month" ? "active" : ""}`}
            onClick={() => setDateFilter("month")}
          >
            This Month
          </button>
        </div>
      </div>

      {/* Selected Period Spotlight Card */}
      {filteredMetrics && (
        <div className="period-spotlight-card">
          <div className="spotlight-header">
            <h3>{filteredMetrics.periodLabel}</h3>
            <span className="badge badge-accent">Active View</span>
          </div>
          <div className="spotlight-metrics">
            <div className="spotlight-item">
              <span className="spotlight-label">Period Revenue</span>
              <strong className="spotlight-value">
                ₦{Number(filteredMetrics.revenue).toLocaleString()}
              </strong>
            </div>
            <div className="spotlight-item">
              <span className="spotlight-label">Orders Count</span>
              <strong className="spotlight-value">
                {filteredMetrics.orderCount}
              </strong>
            </div>
            <div className="spotlight-item">
              <span className="spotlight-label">Avg Order Value</span>
              <strong className="spotlight-value">
                ₦
                {filteredMetrics.orderCount > 0
                  ? Number(
                      Math.round(filteredMetrics.revenue / filteredMetrics.orderCount)
                    ).toLocaleString()
                  : "0"}
              </strong>
            </div>
          </div>
        </div>
      )}

      {/* Core Revenue Stat Grid */}
      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-icon">💰</div>
          <div className="stat-info">
            <span className="stat-label">Total Lifetime Revenue</span>
            <span className="stat-value">₦{stats.totalRevenue.toLocaleString()}</span>
            <span className="stat-sub">All-time earnings</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">📈</div>
          <div className="stat-info">
            <span className="stat-label">Today's Revenue</span>
            <span className="stat-value">₦{stats.dailyRevenue.toLocaleString()}</span>
            <span className="stat-sub">Today's transactions</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">📅</div>
          <div className="stat-info">
            <span className="stat-label">7-Day Revenue</span>
            <span className="stat-value">₦{stats.weeklyRevenue.toLocaleString()}</span>
            <span className="stat-sub">Rolling 7 days</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">👥</div>
          <div className="stat-info">
            <span className="stat-label">Active Customers</span>
            <span className="stat-value">{stats.totalCustomers}</span>
            <span className="stat-sub">Registered buyers</span>
          </div>
        </div>
      </div>

      {/* Orders Breakdown & Top Selling */}
      <div className="dashboard-row">
        <div className="card dashboard-card">
          <div className="card-header">
            <h2>Order Volume & Status</h2>
            <Link to="/orders" className="card-link">Manage orders →</Link>
          </div>
          <div className="order-stats-boxes">
            <div className="order-stat-box">
              <span className="box-number">{stats.totalOrders}</span>
              <span className="box-title">Total Orders</span>
            </div>
            <div className="order-stat-box status-paid">
              <span className="box-number">{stats.paidOrders}</span>
              <span className="box-title">Paid Orders</span>
            </div>
            <div className="order-stat-box status-pending">
              <span className="box-number">{stats.pendingOrders}</span>
              <span className="box-title">Pending Payment</span>
            </div>
          </div>
        </div>

        {/* Top Selling Products */}
        <div className="card dashboard-card">
          <div className="card-header">
            <h2>Top Selling Products</h2>
            <Link to="/products" className="card-link">View catalog →</Link>
          </div>

          {topProducts.length === 0 ? (
            <p className="text-muted">No sales data recorded yet.</p>
          ) : (
            <div className="top-products-list">
              {topProducts.map((p, idx) => (
                <div key={p.product || idx} className="top-product-item">
                  <div className="rank-badge">#{idx + 1}</div>
                  <div className="top-product-details">
                    <span className="top-product-name">{p.product}</span>
                    <span className="top-product-count">{p.total_sold} units sold</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick Navigation Cards */}
      <h2 className="section-title">Quick Operations</h2>
      <div className="quick-actions-grid">
        <Link to="/products" className="quick-action-card">
          <span className="qa-icon">📦</span>
          <h3>Product Catalog</h3>
          <p>Add products, attach gallery images, update pricing and stock.</p>
        </Link>

        <Link to="/orders" className="quick-action-card">
          <span className="qa-icon">🛒</span>
          <h3>POS & Orders</h3>
          <p>Scan barcodes, process customer sales, and print official receipts.</p>
        </Link>

        <Link to="/inventory" className="quick-action-card">
          <span className="qa-icon">📋</span>
          <h3>Inventory Alerts</h3>
          <p>Restock low items and manage stock replenishment.</p>
        </Link>

        <Link to="/customers" className="quick-action-card">
          <span className="qa-icon">👥</span>
          <h3>Customer CRM</h3>
          <p>Review customer lifetime spend (LTV) and purchase history.</p>
        </Link>
      </div>
    </div>
  );
}

export default Dashboard;

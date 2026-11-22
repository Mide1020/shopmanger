import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import useAuth from "../context/useAuth";
import useTheme from "../context/useTheme";

export default function Layout() {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const navItems = [
    { label: "Dashboard", to: "/dashboard", icon: "📊" },
    { label: "Products", to: "/products", icon: "📦" },
    { label: "Orders", to: "/orders", icon: "🛒" },
    { label: "Customers", to: "/customers", icon: "👥" },
    { label: "Inventory", to: "/inventory", icon: "📋" },
    { label: "Invoices", to: "/invoices", icon: "🧾" },
  ];

  return (
    <div className="app-layout">
      {/* Sidebar */}
      <aside className={`sidebar ${mobileMenuOpen ? "open" : ""}`}>
        <div className="sidebar-brand">
          <div className="brand-logo">SM</div>
          <div className="brand-text">
            <h2>ShopManager</h2>
            <span className="badge-admin">Admin Portal</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `nav-link ${isActive ? "active" : ""}`
              }
            >
              <span className="nav-icon">{item.icon}</span>
              <span className="nav-label">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-info">
            <div className="user-avatar">
              {user?.name ? user.name[0].toUpperCase() : "A"}
            </div>
            <div className="user-details">
              <span className="user-name">{user?.name || "Admin"}</span>
              <span className="user-email">{user?.email || ""}</span>
            </div>
          </div>
          <button className="btn-logout" onClick={handleLogout} title="Log out">
            🚪 Logout
          </button>
        </div>
      </aside>

      {/* Main Container */}
      <div className="main-wrapper">
        {/* Top Header */}
        <header className="top-header">
          <button
            className="mobile-toggle"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle Navigation"
          >
            ☰
          </button>
          <div className="header-greeting">
            Welcome back, <strong>{user?.name || "Admin"}</strong>
          </div>
          <div className="header-actions">
            <button
              className="theme-toggle-btn"
              onClick={toggleTheme}
              title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
              aria-label="Toggle Theme"
            >
              {isDark ? "☀️ Light" : "🌙 Dark"}
            </button>
            <span className="status-indicator">
              <span className="dot online"></span> Backend Connected
            </span>
          </div>
        </header>

        {/* Content View */}
        <main className="content-container">
          <Outlet />
        </main>
      </div>

      {mobileMenuOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}
    </div>
  );
}

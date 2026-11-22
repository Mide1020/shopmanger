import { useEffect, useState } from "react";
import api from "../api/client";
import { exportToCSV } from "../utils/exportCsv";

const emptyForm = {
  name: "",
  description: "",
  price: "",
  stock: "",
  category: "",
  image_url: "",
  low_stock_threshold: 5,
};

function Products() {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  // Form & Editing state
  const [form, setForm] = useState(emptyForm);
  const [editingProduct, setEditingProduct] = useState(null);
  const [showModal, setShowModal] = useState(false);

  // Gallery Modal state
  const [galleryProduct, setGalleryProduct] = useState(null);
  const [galleryImages, setGalleryImages] = useState([]);
  const [newImageUrl, setNewImageUrl] = useState("");
  const [galleryLoading, setGalleryLoading] = useState(false);

  const loadProducts = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/products/", {
        params: {
          search: search.trim() || undefined,
          category: categoryFilter || undefined,
          limit: 100,
        },
      });

      const data = res.data;
      let list = [];
      if (Array.isArray(data)) {
        list = data;
      } else if (data?.items && Array.isArray(data.items)) {
        list = data.items;
      } else {
        const found = [data?.products, data?.data, data?.results].find(Array.isArray);
        list = found || [];
      }
      setProducts(list);
    } catch (err) {
      console.error("Products fetch error:", err);
      setError("Could not load products from server");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, [categoryFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadProducts();
  };

  const handleInputChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const openAddModal = () => {
    setEditingProduct(null);
    setForm(emptyForm);
    setError("");
    setSuccess("");
    setShowModal(true);
  };

  const openEditModal = (p) => {
    setEditingProduct(p);
    setForm({
      name: p.name || "",
      description: p.description || "",
      price: p.price ?? "",
      stock: p.stock ?? "",
      category: p.category || "",
      image_url: p.image_url || "",
      low_stock_threshold: p.low_stock_threshold ?? 5,
    });
    setError("");
    setSuccess("");
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingProduct(null);
    setForm(emptyForm);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    const payload = {
      name: form.name.trim(),
      description: form.description ? form.description.trim() : null,
      price: Number(form.price),
      stock: Number(form.stock),
      category: form.category ? form.category.trim() : null,
      image_url: form.image_url ? form.image_url.trim() : null,
      low_stock_threshold: Number(form.low_stock_threshold) || 5,
    };

    try {
      if (editingProduct) {
        await api.put(`/products/${editingProduct.id}`, payload);
        setSuccess(`Product "${payload.name}" updated successfully!`);
      } else {
        await api.post("/products/", payload);
        setSuccess(`Product "${payload.name}" added successfully!`);
      }
      closeModal();
      loadProducts();
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(
        typeof detail === "string"
          ? detail
          : "Could not save product. Check inputs."
      );
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete "${name}"?`)) return;
    setError("");
    setSuccess("");
    try {
      await api.delete(`/products/${id}`);
      setSuccess(`Product "${name}" deleted.`);
      loadProducts();
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(typeof detail === "string" ? detail : "Could not delete product");
    }
  };

  // Image Gallery Handlers
  const openGalleryModal = async (product) => {
    setGalleryProduct(product);
    setNewImageUrl("");
    setGalleryLoading(true);
    try {
      const res = await api.get(`/products/${product.id}/images/`);
      setGalleryImages(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Gallery fetch error:", err);
      setGalleryImages([]);
    } finally {
      setGalleryLoading(false);
    }
  };

  const handleAddImage = async (e) => {
    e.preventDefault();
    if (!newImageUrl.trim() || !galleryProduct) return;
    try {
      await api.post(`/products/${galleryProduct.id}/images/`, {
        image_url: newImageUrl.trim(),
        is_primary: galleryImages.length === 0,
      });
      setNewImageUrl("");
      const res = await api.get(`/products/${galleryProduct.id}/images/`);
      setGalleryImages(Array.isArray(res.data) ? res.data : []);
      loadProducts();
    } catch (err) {
      console.error("Add image error:", err);
      alert("Could not attach image. Check URL.");
    }
  };

  const handleDeleteImage = async (imageId) => {
    if (!window.confirm("Delete this image?")) return;
    try {
      await api.delete(`/products/${galleryProduct.id}/images/${imageId}`);
      setGalleryImages(galleryImages.filter((img) => img.id !== imageId));
      loadProducts();
    } catch (err) {
      console.error("Delete image error:", err);
      alert("Could not delete image.");
    }
  };

  // CSV Export
  const handleExportCSV = () => {
    exportToCSV(products, "shopmanager_products", [
      { label: "Product ID", key: "id" },
      { label: "Product Name", key: "name" },
      { label: "Category", key: (p) => p.category || "General" },
      { label: "Price (NGN)", key: "price" },
      { label: "Stock", key: "stock" },
      { label: "Low Stock Threshold", key: "low_stock_threshold" },
      { label: "Description", key: (p) => p.description || "" },
      { label: "Image URL", key: (p) => p.image_url || "" },
    ]);
  };

  const categories = Array.from(
    new Set(products.map((p) => p.category).filter(Boolean))
  );

  return (
    <div className="products-page">
      <div className="page-header">
        <div>
          <h1>Product Catalog</h1>
          <p className="page-subtitle">Add, edit, track stock and manage shop inventory</p>
        </div>
        <div className="header-actions-group">
          <button className="btn-secondary" onClick={handleExportCSV}>
            📥 Export CSV
          </button>
          <button className="btn-primary" onClick={openAddModal}>
            ➕ Add Product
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
            placeholder="Search by name, SKU or ID..."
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
                loadProducts();
              }}
            >
              Clear
            </button>
          )}
        </form>

        <div className="category-filter">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="">All Categories ({products.length})</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Products Table */}
      {loading ? (
        <div className="page-loading">
          <div className="spinner"></div>
          <p>Loading products...</p>
        </div>
      ) : products.length === 0 ? (
        <div className="empty-card">
          <p>No products found. Start by adding one!</p>
          <button className="btn-primary" onClick={openAddModal}>
            Add First Product
          </button>
        </div>
      ) : (
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Image</th>
                <th>SKU / ID</th>
                <th>Name</th>
                <th>Category</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const isLowStock = p.stock <= (p.low_stock_threshold || 5);
                return (
                  <tr key={p.id}>
                    <td>
                      <div className="product-thumbnail">
                        {p.image_url ? (
                          <img
                            src={p.image_url}
                            alt={p.name}
                            onError={(e) => {
                              e.target.style.display = "none";
                            }}
                          />
                        ) : (
                          <span className="thumbnail-fallback">📦</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span className="sku-tag">#{p.id}</span>
                    </td>
                    <td>
                      <strong>{p.name}</strong>
                      {p.description && (
                        <div className="text-muted text-small">{p.description}</div>
                      )}
                    </td>
                    <td>
                      <span className="badge badge-category">
                        {p.category || "General"}
                      </span>
                    </td>
                    <td>
                      <strong>₦{Number(p.price ?? 0).toLocaleString()}</strong>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          isLowStock ? "badge-danger" : "badge-success"
                        }`}
                      >
                        {p.stock} units
                      </span>
                    </td>
                    <td>
                      {isLowStock ? (
                        <span className="text-danger text-bold">⚠️ Low Stock</span>
                      ) : (
                        <span className="text-success">In Stock</span>
                      )}
                    </td>
                    <td>
                      <div className="action-buttons">
                        <button
                          className="btn-sm btn-secondary"
                          onClick={() => openGalleryModal(p)}
                          title="View & Add Product Images"
                        >
                          📷 Photos
                        </button>
                        <button
                          className="btn-sm btn-edit"
                          onClick={() => openEditModal(p)}
                        >
                          ✏️ Edit
                        </button>
                        <button
                          className="btn-sm btn-delete"
                          onClick={() => handleDelete(p.id, p.name)}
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

      {/* Modal for Add / Edit Product */}
      {showModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h2>{editingProduct ? "Edit Product" : "Add New Product"}</h2>
              <button className="modal-close" onClick={closeModal}>
                ✕
              </button>
            </div>
            <form onSubmit={handleSubmit} className="modal-form">
              <div className="form-group">
                <label>Product Name *</label>
                <input
                  name="name"
                  value={form.name}
                  onChange={handleInputChange}
                  placeholder="e.g. Wireless Ergonomic Mouse"
                  required
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Category</label>
                  <input
                    name="category"
                    value={form.category}
                    onChange={handleInputChange}
                    placeholder="e.g. Electronics, Office"
                  />
                </div>
                <div className="form-group">
                  <label>Primary Image URL</label>
                  <input
                    name="image_url"
                    value={form.image_url}
                    onChange={handleInputChange}
                    placeholder="https://...image.jpg"
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Price (₦) *</label>
                  <input
                    name="price"
                    type="number"
                    min="1"
                    step="0.01"
                    value={form.price}
                    onChange={handleInputChange}
                    placeholder="e.g. 5000"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Initial Stock *</label>
                  <input
                    name="stock"
                    type="number"
                    min="0"
                    value={form.stock}
                    onChange={handleInputChange}
                    placeholder="e.g. 50"
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Low Stock Alert Threshold</label>
                <input
                  name="low_stock_threshold"
                  type="number"
                  min="1"
                  value={form.low_stock_threshold}
                  onChange={handleInputChange}
                  placeholder="Alert when stock falls below this (default: 5)"
                />
              </div>

              <div className="form-group">
                <label>Description</label>
                <textarea
                  name="description"
                  rows="3"
                  value={form.description}
                  onChange={handleInputChange}
                  placeholder="Optional details or specifications"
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
                  {editingProduct ? "Save Changes" : "Create Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal for Product Image Gallery */}
      {galleryProduct && (
        <div className="modal-backdrop">
          <div className="modal-card modal-lg">
            <div className="modal-header">
              <h2>Photos for "{galleryProduct.name}"</h2>
              <button
                className="modal-close"
                onClick={() => setGalleryProduct(null)}
              >
                ✕
              </button>
            </div>
            <div className="modal-body">
              {/* Add image form */}
              <form onSubmit={handleAddImage} className="gallery-add-form">
                <input
                  type="url"
                  placeholder="Paste image URL (https://...jpg/png)..."
                  value={newImageUrl}
                  onChange={(e) => setNewImageUrl(e.target.value)}
                  required
                />
                <button type="submit" className="btn-primary">
                  Attach Photo
                </button>
              </form>

              {galleryLoading ? (
                <div className="page-loading">
                  <div className="spinner"></div>
                  <p>Loading photos...</p>
                </div>
              ) : galleryImages.length === 0 ? (
                <div className="empty-card">
                  <p>No photos attached to this product yet.</p>
                </div>
              ) : (
                <div className="gallery-grid">
                  {galleryImages.map((img) => (
                    <div key={img.id} className="gallery-item-card">
                      <img src={img.image_url} alt="Product view" />
                      <div className="gallery-item-footer">
                        {img.is_primary && (
                          <span className="badge badge-accent">Primary</span>
                        )}
                        <button
                          type="button"
                          className="btn-icon-danger"
                          onClick={() => handleDeleteImage(img.id)}
                          title="Delete photo"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setGalleryProduct(null)}
              >
                Close Gallery
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Products;

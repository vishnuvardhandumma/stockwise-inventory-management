import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getLowStockProducts } from '../services/dashboardService.js';
import { formatNumber } from '../utils/formatters.js';

const getAlertStatus = (item) => {
  if (item.quantity === 0) {
    return {
      key: 'out',
      label: 'Out of Stock',
      badgeClass: 'badge badge-danger',
      qtyClass: 'qty-danger',
    };
  }
  return {
    key: 'low',
    label: 'Low Stock',
    badgeClass: 'badge badge-warning',
    qtyClass: 'qty-warning',
  };
};

function Alerts() {
  const [lowStockItems, setLowStockItems] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchAlerts = useCallback(async (isCancelled = () => false) => {
    setLoading(true);
    setError('');

    try {
      const data = await getLowStockProducts();
      if (isCancelled()) return;
      setLowStockItems(data);
    } catch (err) {
      if (isCancelled()) return;
      setLowStockItems([]);
      setError(err.message || 'Failed to load low-stock alerts.');
    } finally {
      if (!isCancelled()) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchAlerts(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [fetchAlerts]);

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return lowStockItems;
    return lowStockItems.filter(
      (item) =>
        item.name?.toLowerCase().includes(query) ||
        item.sku?.toLowerCase().includes(query)
    );
  }, [lowStockItems, searchQuery]);

  const outOfStockCount = useMemo(
    () => lowStockItems.filter((item) => item.quantity === 0).length,
    [lowStockItems]
  );

  const lowStockOnlyCount = useMemo(
    () => lowStockItems.filter((item) => item.quantity > 0).length,
    [lowStockItems]
  );

  const displayKpiValue = (count, loading, error) => {
    if (loading) {
      return 'Loading...';
    } else if (error) {
      return '—';
    } else {
      return formatNumber(count);
    }
  };

  return (
    <div className="alerts-page">
      <section className="dashboard-intro-card">
        <div className="dashboard-intro-row">
          <div>
            <p className="dashboard-eyebrow">Restock Monitoring</p>
            <h2 className="dashboard-heading">Low-Stock Alerts</h2>
            <p className="dashboard-description">
              In-app alert monitor highlighting active products with zero stock or stock at or below their minimum threshold.
            </p>
          </div>

          <div className="header-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => fetchAlerts()}
              disabled={loading}
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
            <Link to="/inventory" className="btn-primary btn-link">
              Manage Stock in Inventory
            </Link>
          </div>
        </div>
      </section>

      <div className="alerts-summary-grid">
        <article className="kpi-slot-card">
          <span className="kpi-slot-label">Total Alert Items</span>
          <div className={`kpi-value ${loading ? 'kpi-value-loading' : ''}`}>
            {displayKpiValue(lowStockItems.length, loading, error)}
          </div>
          <span className="kpi-slot-note">Active items requiring restock review</span>
        </article>

        <article className={`kpi-slot-card ${outOfStockCount > 0 ? 'kpi-slot-card-danger' : ''}`}>
          <span className="kpi-slot-label">Out of Stock (0 Qty)</span>
          <div className={`kpi-value ${loading ? 'kpi-value-loading' : ''}`}>
            {displayKpiValue(outOfStockCount, loading, error)}
          </div>
          <span className="kpi-slot-note">Products completely depleted</span>
        </article>

        <article className={`kpi-slot-card ${lowStockOnlyCount > 0 ? 'kpi-slot-card-alert' : ''}`}>
          <span className="kpi-slot-label">Low Stock (&le; Min Level)</span>
          <div className={`kpi-value ${loading ? 'kpi-value-loading' : ''}`}>
            {displayKpiValue(lowStockOnlyCount, loading, error)}
          </div>
          <span className="kpi-slot-note">Items with stock above 0 at or below threshold</span>
        </article>
      </div>

      <section className="panel-card" aria-labelledby="alerts-table-title">
        <div className="panel-header products-toolbar-header">
          <div className="products-title-group">
            <h3 id="alerts-table-title" className="section-title">Products Requiring Restocking</h3>
            <span
              className={`section-tag ${
                outOfStockCount > 0
                  ? 'section-tag-danger'
                  : lowStockItems.length > 0
                    ? 'section-tag-warning'
                    : ''
              }`}
            >
              {loading
                ? 'Checking...'
                : `${filteredItems.length} ${filteredItems.length === 1 ? 'alert' : 'alerts'}`}
            </span>
          </div>

          <div className="products-filters">
            <div className="filter-search">
              <label htmlFor="alerts-search" className="sr-only">
                Search alerts by product name or SKU
              </label>
              <input
                id="alerts-search"
                type="search"
                className="form-input filter-input"
                placeholder="Search by product name or SKU..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
            </div>

            {searchQuery.trim() && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setSearchQuery('')}
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="state-box" role="status">
            <span className="spinner" aria-hidden="true" />
            <p>Loading low-stock alerts...</p>
          </div>
        ) : error ? (
          <div className="state-box state-box-error" role="alert">
            <p>{error}</p>
            <button type="button" className="btn-retry" onClick={() => fetchAlerts()}>
              Retry
            </button>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="reserved-box">
            <p className="reserved-title">
              {searchQuery.trim() ? 'No Matching Alerts Found' : 'All Stock Levels Healthy'}
            </p>
            <p className="reserved-copy">
              {searchQuery.trim()
                ? 'No low-stock or out-of-stock products match your search query.'
                : 'No active products are currently at or below their minimum stock level.'}
            </p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product Name</th>
                  <th>SKU</th>
                  <th>Category</th>
                  <th className="text-right">Current Qty</th>
                  <th className="text-right">Min Stock Level</th>
                  <th>Unit</th>
                  <th>Stock Status</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((item) => {
                  const status = getAlertStatus(item);

                  return (
                    <tr key={item._id}>
                      <td className="cell-strong">{item.name}</td>
                      <td>
                        <span className="sku-chip">{item.sku}</span>
                      </td>
                      <td>{item.category}</td>
                      <td className="text-right">
                        <span className={status.qtyClass}>{formatNumber(item.quantity)}</span>
                      </td>
                      <td className="text-right">{formatNumber(item.minStockLevel)}</td>
                      <td>{item.unit}</td>
                      <td>
                        <span className={status.badgeClass}>{status.label}</span>
                      </td>
                      <td className="text-right">
                        <Link to="/inventory" className="btn-table-edit btn-link">
                          Restock
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default Alerts;

import { useCallback, useEffect, useState } from 'react';
import {
  getDashboardStats,
  getLowStockProducts,
  getRecentActivity,
} from '../services/dashboardService.js';

// Re-export the functions for backward compatibility if needed, but they are already exported.
import { formatDateTime, formatINR, formatNumber } from '../utils/formatters.js';

const MOVEMENT_BADGE_CLASSES = {
  STOCK_IN: 'badge badge-success',
  SALE: 'badge badge-primary',
  STOCK_OUT: 'badge badge-warning',
  ADJUSTMENT: 'badge badge-neutral',
};

const MOVEMENT_LABELS = {
  STOCK_IN: 'Stock In',
  SALE: 'Sale',
  STOCK_OUT: 'Stock Out',
  ADJUSTMENT: 'Adjustment',
};

function Dashboard() {
  const [stats, setStats] = useState(null);
  const [lowStockProducts, setLowStockProducts] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);

  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState({
    stats: '',
    lowStock: '',
    activity: '',
  });

  const fetchDashboardData = useCallback(async (isCancelled = () => false) => {
    setLoading(true);
    setErrors({ stats: '', lowStock: '', activity: '' });

    const [statsResult, lowStockResult, activityResult] = await Promise.allSettled([
      getDashboardStats(),
      getLowStockProducts(),
      getRecentActivity(),
    ]);

    if (isCancelled()) return;

    const nextErrors = { stats: '', lowStock: '', activity: '' };

    if (statsResult.status === 'fulfilled') {
      setStats(statsResult.value);
    } else {
      setStats(null);
      nextErrors.stats = statsResult.reason?.message || 'Failed to load dashboard statistics.';
    }

    if (lowStockResult.status === 'fulfilled') {
      setLowStockProducts(lowStockResult.value);
    } else {
      setLowStockProducts([]);
      nextErrors.lowStock = lowStockResult.reason?.message || 'Failed to load low-stock alerts.';
    }

    if (activityResult.status === 'fulfilled') {
      setRecentActivity(activityResult.value);
    } else {
      setRecentActivity([]);
      nextErrors.activity = activityResult.reason?.message || 'Failed to load recent inventory activity.';
    }

    setErrors(nextErrors);
    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchDashboardData(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [fetchDashboardData]);

  const kpiCards = [
    {
      id: 'total-products',
      label: 'Total Products',
      value: stats ? formatNumber(stats.totalProducts) : '—',
      note: 'Active products in catalog',
    },
    {
      id: 'available-stock',
      label: 'Available Stock',
      value: stats ? formatNumber(stats.totalAvailableStock) : '—',
      note: 'Total units across active items',
    },
    {
      id: 'inventory-value',
      label: 'Inventory Value',
      value: stats ? formatINR(stats.inventoryValue) : '—',
      note: 'Cost valuation (quantity × cost price)',
    },
    {
      id: 'total-sales-revenue',
      label: 'Total Sales Revenue',
      value: stats ? formatINR(stats.totalSalesRevenue) : '—',
      note: 'Revenue from completed sales',
    },
    {
      id: 'total-sales',
      label: 'Total Sales',
      value: stats ? formatNumber(stats.totalSales) : '—',
      note: 'Completed sales transactions',
    },
    {
      id: 'low-stock-count',
      label: 'Low Stock Count',
      value: stats ? formatNumber(stats.lowStockCount) : '—',
      note: 'Items at or below minimum level',
      alert: Boolean(stats && stats.lowStockCount > 0),
    },
  ];

  const uniqueErrorMessages = Array.from(
    new Set([errors.stats, errors.lowStock, errors.activity].filter(Boolean))
  );
  const hasAnyError = uniqueErrorMessages.length > 0;

  return (
    <div className="dashboard-page">
      <section className="dashboard-intro-card">
        <div className="dashboard-intro-row">
          <div>
            <p className="dashboard-eyebrow">Operations Overview</p>
            <h2 className="dashboard-heading">Welcome to StockWise</h2>
            <p className="dashboard-description">
              Live inventory valuation, sales totals, restock alerts, and recent stock movements fetched directly from your database.
            </p>
          </div>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => fetchDashboardData()}
            disabled={loading}
          >
            {loading ? 'Refreshing...' : 'Refresh Data'}
          </button>
        </div>
      </section>

      {hasAnyError && (
        <div className="alert-banner alert-error" role="alert">
          <div>
            <strong>Unable to load all dashboard data.</strong>
            <p className="alert-detail">{uniqueErrorMessages.join(' ')}</p>
          </div>
          <button
            type="button"
            className="btn-retry"
            onClick={() => fetchDashboardData()}
            disabled={loading}
          >
            Retry
          </button>
        </div>
      )}

      <section className="dashboard-section" aria-labelledby="kpi-section-title">
        <div className="section-header">
          <h3 id="kpi-section-title" className="section-title">Key Performance Indicators</h3>
          <span className="section-tag">{loading ? 'Loading metrics...' : 'Live database metrics'}</span>
        </div>

        <div className="kpi-grid">
          {kpiCards.map((card) => (
            <article
              key={card.id}
              className={`kpi-slot-card ${card.alert ? 'kpi-slot-card-alert' : ''}`}
            >
              <span className="kpi-slot-label">{card.label}</span>
              <div className={`kpi-value ${loading ? 'kpi-value-loading' : ''}`}>
                {loading ? 'Loading...' : card.value}
              </div>
              <span className="kpi-slot-note">{card.note}</span>
            </article>
          ))}
        </div>
      </section>

      <div className="dashboard-two-col">
        <section className="panel-card" aria-labelledby="charts-section-title">
          <div className="panel-header">
            <h3 id="charts-section-title" className="section-title">Inventory &amp; Sales Charts</h3>
            <span className="section-tag">Future Analytics</span>
          </div>
          <div className="reserved-box reserved-box-tall">
            <p className="reserved-title">Analytics Endpoint Pending</p>
            <p className="reserved-copy">
              Historical time-series and category chart endpoints are not yet provided by the backend. Charts will be connected here once a dedicated analytics endpoint is added.
            </p>
          </div>
        </section>

        <section className="panel-card" aria-labelledby="alerts-section-title">
          <div className="panel-header">
            <h3 id="alerts-section-title" className="section-title">Low-Stock Alerts</h3>
            <span className={`section-tag ${lowStockProducts.length > 0 ? 'section-tag-warning' : ''}`}>
              {loading ? 'Checking...' : `${lowStockProducts.length} ${lowStockProducts.length === 1 ? 'item' : 'items'}`}
            </span>
          </div>

          {loading ? (
            <div className="state-box" role="status">
              <span className="spinner" aria-hidden="true" />
              <p>Loading low-stock alerts...</p>
            </div>
          ) : errors.lowStock ? (
            <div className="state-box state-box-error" role="alert">
              <p>{errors.lowStock}</p>
            </div>
          ) : lowStockProducts.length === 0 ? (
            <div className="reserved-box reserved-box-tall">
              <p className="reserved-title">No Low-Stock Alerts</p>
              <p className="reserved-copy">
                All active products currently have stock above their configured minimum levels.
              </p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>SKU</th>
                    <th>Category</th>
                    <th className="text-right">Available</th>
                    <th className="text-right">Min Level</th>
                  </tr>
                </thead>
                <tbody>
                  {lowStockProducts.map((item) => (
                    <tr key={item._id}>
                      <td className="cell-strong">{item.name}</td>
                      <td>
                        <span className="sku-chip">{item.sku}</span>
                      </td>
                      <td>{item.category}</td>
                      <td className="text-right">
                        <span className="qty-warning">
                          {formatNumber(item.quantity)}
                          {item.unit ? ` ${item.unit}` : ''}
                        </span>
                      </td>
                      <td className="text-right">{formatNumber(item.minStockLevel)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <section className="panel-card" aria-labelledby="activity-section-title">
        <div className="panel-header">
          <h3 id="activity-section-title" className="section-title">Recent Inventory Activity</h3>
          <span className="section-tag">
            {loading ? 'Loading...' : `Latest ${recentActivity.length} movements`}
          </span>
        </div>

        {loading ? (
          <div className="state-box" role="status">
            <span className="spinner" aria-hidden="true" />
            <p>Loading recent inventory activity...</p>
          </div>
        ) : errors.activity ? (
          <div className="state-box state-box-error" role="alert">
            <p>{errors.activity}</p>
          </div>
        ) : recentActivity.length === 0 ? (
          <div className="reserved-box">
            <p className="reserved-title">No Inventory Activity Yet</p>
            <p className="reserved-copy">
              Stock-in entries, sales deductions, and manual stock adjustments will appear here once recorded.
            </p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Movement</th>
                  <th className="text-right">Qty</th>
                  <th className="text-right">Previous</th>
                  <th className="text-right">New</th>
                  <th>Date &amp; Time</th>
                </tr>
              </thead>
              <tbody>
                {recentActivity.map((activity) => {
                  const badgeClass = MOVEMENT_BADGE_CLASSES[activity.movementType] || 'badge badge-neutral';
                  const movementLabel = MOVEMENT_LABELS[activity.movementType] || activity.movementType;
                  const unitSuffix = activity.product?.unit ? ` ${activity.product.unit}` : '';

                  return (
                    <tr key={activity._id}>
                      <td className="cell-strong">
                        {activity.product?.name || 'Unavailable Product'}
                      </td>
                      <td>
                        <span className="sku-chip">{activity.product?.sku || '—'}</span>
                      </td>
                      <td>
                        <span className={badgeClass}>{movementLabel}</span>
                      </td>
                      <td className="text-right">
                        {formatNumber(activity.quantity)}
                        {unitSuffix}
                      </td>
                      <td className="text-right">{formatNumber(activity.previousQuantity)}</td>
                      <td className="text-right cell-strong">{formatNumber(activity.newQuantity)}</td>
                      <td className="cell-muted">{formatDateTime(activity.createdAt)}</td>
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

export default Dashboard;

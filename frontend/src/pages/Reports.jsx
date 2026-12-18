import { useCallback, useEffect, useMemo, useState } from 'react';
import { getDashboardStats } from '../services/dashboardService.js';
import { getProducts } from '../services/productService.js';
import { getSales } from '../services/saleService.js';
import { getInventoryHistory } from '../services/inventoryService.js';
import { formatDateTime, formatINR, formatNumber } from '../utils/formatters.js';

const REPORT_RECORD_LIMIT = 100;

const MOVEMENT_TYPE_ORDER = ['STOCK_IN', 'SALE', 'ADJUSTMENT', 'STOCK_OUT'];
const MOVEMENT_LABELS = {
  STOCK_IN: 'Stock In',
  SALE: 'Sale',
  ADJUSTMENT: 'Adjustment',
  STOCK_OUT: 'Stock Out',
};
const MOVEMENT_BAR_COLORS = {
  STOCK_IN: '#15803d',
  SALE: '#1e3a8a',
  ADJUSTMENT: '#475569',
  STOCK_OUT: '#b45309',
};

const shortId = (id) => {
  if (!id || typeof id !== 'string') return '—';
  return id.length > 8 ? `...${id.slice(-8)}` : id;
};

const formatDateKey = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
};

function HorizontalBarChart({ items, formatValue, emptyTitle, emptyCopy }) {
  if (!items || items.length === 0) {
    return (
      <div className="reserved-box reserved-box-tall">
        <p className="reserved-title">{emptyTitle}</p>
        <p className="reserved-copy">{emptyCopy}</p>
      </div>
    );
  }

  const maxValue = Math.max(...items.map((item) => item.value), 0);

  return (
    <div className="chart-list" role="list">
      {items.map((item) => {
        const widthPct = maxValue > 0 ? Math.max((item.value / maxValue) * 100, item.value > 0 ? 4 : 0) : 0;

        return (
          <div key={item.key} className="chart-row" role="listitem">
            <div className="chart-row-meta">
              <span className="chart-label" title={item.label}>
                {item.label}
              </span>
              <span className="chart-value">{formatValue(item.value)}</span>
            </div>
            <div className="chart-track" aria-hidden="true">
              <div
                className="chart-fill"
                style={{
                  width: `${widthPct}%`,
                  backgroundColor: item.color || '#1e3a8a',
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Reports() {
  const [stats, setStats] = useState(null);
  const [products, setProducts] = useState([]);
  const [salesState, setSalesState] = useState({ sales: [], totalRecords: 0 });
  const [historyState, setHistoryState] = useState({ movements: [], totalRecords: 0 });

  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState({
    stats: '',
    products: '',
    sales: '',
    history: '',
  });

  const fetchReportData = useCallback(async (isCancelled = () => false) => {
    setLoading(true);
    setErrors({ stats: '', products: '', sales: '', history: '' });

    const [statsRes, productsRes, salesRes, historyRes] = await Promise.allSettled([
      getDashboardStats(),
      getProducts(),
      getSales(1, REPORT_RECORD_LIMIT),
      getInventoryHistory(1, REPORT_RECORD_LIMIT),
    ]);

    if (isCancelled()) return;

    const nextErrors = { stats: '', products: '', sales: '', history: '' };

    if (statsRes.status === 'fulfilled') {
      setStats(statsRes.value);
    } else {
      setStats(null);
      nextErrors.stats = statsRes.reason?.message || 'Failed to load business overview stats.';
    }

    if (productsRes.status === 'fulfilled') {
      setProducts(productsRes.value);
    } else {
      setProducts([]);
      nextErrors.products = productsRes.reason?.message || 'Failed to load active products.';
    }

    if (salesRes.status === 'fulfilled') {
      setSalesState({
        sales: salesRes.value.sales,
        totalRecords: salesRes.value.totalRecords,
      });
    } else {
      setSalesState({ sales: [], totalRecords: 0 });
      nextErrors.sales = salesRes.reason?.message || 'Failed to load sales records.';
    }

    if (historyRes.status === 'fulfilled') {
      setHistoryState({
        movements: historyRes.value.movements,
        totalRecords: historyRes.value.totalRecords,
      });
    } else {
      setHistoryState({ movements: [], totalRecords: 0 });
      nextErrors.history = historyRes.reason?.message || 'Failed to load inventory movement history.';
    }

    setErrors(nextErrors);
    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchReportData(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [fetchReportData]);

  // Sales report summaries computed strictly from retrieved sales
  const retrievedSalesSummary = useMemo(() => {
    const rows = salesState.sales;
    const totalRevenue = rows.reduce((sum, sale) => sum + Number(sale.totalAmount || 0), 0);
    const totalItemsSold = rows.reduce(
      (sum, sale) =>
        sum +
        (Array.isArray(sale.items)
          ? sale.items.reduce((itemSum, item) => itemSum + Number(item.quantity || 0), 0)
          : 0),
      0
    );
    const averageOrderValue = rows.length > 0 ? totalRevenue / rows.length : 0;

    return {
      count: rows.length,
      totalRevenue,
      totalItemsSold,
      averageOrderValue,
    };
  }, [salesState.sales]);

  // Current inventory summary computed strictly from active products
  const currentInventorySummary = useMemo(() => {
    const productCount = products.length;
    const totalAvailableStock = products.reduce(
      (sum, product) => sum + Number(product.quantity || 0),
      0
    );
    const belowMinimumCount = products.filter(
      (product) => product.quantity <= product.minStockLevel
    ).length;
    const outOfStockCount = products.filter((product) => product.quantity === 0).length;

    return {
      productCount,
      totalAvailableStock,
      belowMinimumCount,
      outOfStockCount,
    };
  }, [products]);

  // Historical movement totals grouped by movementType from retrieved movements
  const movementTotalsByType = useMemo(() => {
    const counts = {
      STOCK_IN: { count: 0, units: 0 },
      SALE: { count: 0, units: 0 },
      ADJUSTMENT: { count: 0, units: 0 },
      STOCK_OUT: { count: 0, units: 0 },
    };

    for (const movement of historyState.movements) {
      const type = movement.movementType;
      if (!counts[type]) {
        counts[type] = { count: 0, units: 0 };
      }
      counts[type].count += 1;
      counts[type].units += Number(movement.quantity || 0);
    }

    return counts;
  }, [historyState.movements]);

  // Chart 1: Sales revenue grouped by sale date
  const salesByDateChart = useMemo(() => {
    const grouped = new Map();

    // Reverse chronological records sorted chronologically for chart display
    const chronological = [...salesState.sales].sort(
      (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
    );

    for (const sale of chronological) {
      const dateLabel = formatDateKey(sale.createdAt) || 'Unknown Date';
      grouped.set(dateLabel, (grouped.get(dateLabel) || 0) + Number(sale.totalAmount || 0));
    }

    return Array.from(grouped.entries()).map(([label, value]) => ({
      key: label,
      label,
      value,
      color: '#1e3a8a',
    }));
  }, [salesState.sales]);

  // Chart 2: Inventory movement counts by movement type
  const movementCountsChart = useMemo(() => {
    if (historyState.movements.length === 0) return [];
    return MOVEMENT_TYPE_ORDER.map((type) => ({
      key: type,
      label: MOVEMENT_LABELS[type],
      value: movementTotalsByType[type]?.count || 0,
      color: MOVEMENT_BAR_COLORS[type],
    }));
  }, [historyState.movements.length, movementTotalsByType]);

  // Chart 3: Current stock by active product
  const stockByProductChart = useMemo(
    () =>
      products.map((product) => ({
        key: product._id,
        label: `${product.name} (${product.sku})`,
        value: Number(product.quantity || 0),
        color:
          product.quantity === 0
            ? '#dc2626'
            : product.quantity <= product.minStockLevel
              ? '#d97706'
              : '#1e3a8a',
      })),
    [products]
  );

  const uniqueErrors = Array.from(
    new Set([errors.stats, errors.products, errors.sales, errors.history].filter(Boolean))
  );

  const kpiCards = [
    {
      id: 'active-products',
      label: 'Total Active Products',
      value: stats ? formatNumber(stats.totalProducts) : '—',
      note: 'From /api/dashboard/stats',
    },
    {
      id: 'available-stock',
      label: 'Total Available Stock',
      value: stats ? formatNumber(stats.totalAvailableStock) : '—',
      note: 'Units across active catalog',
    },
    {
      id: 'inventory-value',
      label: 'Inventory Value',
      value: stats ? formatINR(stats.inventoryValue) : '—',
      note: 'Cost valuation (quantity × cost price)',
    },
    {
      id: 'sales-revenue',
      label: 'Total Sales Revenue',
      value: stats ? formatINR(stats.totalSalesRevenue) : '—',
      note: 'All completed sales',
    },
    {
      id: 'sales-count',
      label: 'Number of Sales',
      value: stats ? formatNumber(stats.totalSales) : '—',
      note: 'Completed sales transactions',
    },
    {
      id: 'low-stock',
      label: 'Low-Stock Count',
      value: stats ? formatNumber(stats.lowStockCount) : '—',
      note: 'Active items at or below minimum',
    },
  ];

  return (
    <div className="reports-page">
      <section className="dashboard-intro-card">
        <div className="dashboard-intro-row">
          <div>
            <p className="dashboard-eyebrow">Analytics &amp; Summaries</p>
            <h2 className="dashboard-heading">Reports &amp; Analytics</h2>
            <p className="dashboard-description">
              Live business overview, sales ledger, current inventory breakdown, and movement analytics computed strictly from actual database records.
            </p>
          </div>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => fetchReportData()}
            disabled={loading}
          >
            {loading ? 'Refreshing...' : 'Refresh Reports'}
          </button>
        </div>
      </section>

      {uniqueErrors.length > 0 && (
        <div className="alert-banner alert-error" role="alert">
          <div>
            <strong>Some report sections failed to load.</strong>
            <p className="alert-detail">{uniqueErrors.join(' ')}</p>
          </div>
          <button
            type="button"
            className="btn-retry"
            onClick={() => fetchReportData()}
            disabled={loading}
          >
            Retry
          </button>
        </div>
      )}

      {/* A. Business Overview */}
      <section className="dashboard-section" aria-labelledby="reports-overview-title">
        <div className="section-header">
          <h3 id="reports-overview-title" className="section-title">A. Business Overview</h3>
          <span className="section-tag">{loading ? 'Loading...' : 'Live /api/dashboard/stats'}</span>
        </div>

        <div className="kpi-grid">
          {kpiCards.map((card) => (
            <article key={card.id} className="kpi-slot-card">
              <span className="kpi-slot-label">{card.label}</span>
              <div className={`kpi-value ${loading ? 'kpi-value-loading' : ''}`}>
                {loading ? 'Loading...' : card.value}
              </div>
              <span className="kpi-slot-note">{card.note}</span>
            </article>
          ))}
        </div>
      </section>

      {/* B. Sales Report */}
      <section className="panel-card" aria-labelledby="sales-report-title">
        <div className="panel-header products-toolbar-header">
          <div className="products-title-group">
            <h3 id="sales-report-title" className="section-title">B. Sales Report</h3>
            <span className="section-tag">
              {loading
                ? 'Loading...'
                : `Showing ${formatNumber(salesState.sales.length)} of ${formatNumber(salesState.totalRecords)} sales`}
            </span>
          </div>
        </div>

        {loading ? (
          <div className="state-box" role="status">
            <span className="spinner" aria-hidden="true" />
            <p>Loading sales report...</p>
          </div>
        ) : errors.sales ? (
          <div className="state-box state-box-error" role="alert">
            <p>{errors.sales}</p>
          </div>
        ) : salesState.sales.length === 0 ? (
          <div className="reserved-box">
            <p className="reserved-title">No Sales Records Found</p>
            <p className="reserved-copy">
              No completed sales exist in the database yet.
            </p>
          </div>
        ) : (
          <>
            <div className="report-summary-strip">
              <div className="report-summary-item">
                <span className="summary-pill-label">Retrieved Sales</span>
                <span className="report-summary-val">{formatNumber(retrievedSalesSummary.count)}</span>
              </div>
              <div className="report-summary-item">
                <span className="summary-pill-label">Retrieved Units Sold</span>
                <span className="report-summary-val">{formatNumber(retrievedSalesSummary.totalItemsSold)}</span>
              </div>
              <div className="report-summary-item">
                <span className="summary-pill-label">Retrieved Sales Revenue</span>
                <span className="report-summary-val">{formatINR(retrievedSalesSummary.totalRevenue)}</span>
              </div>
              <div className="report-summary-item">
                <span className="summary-pill-label">Avg. Sale Amount (Retrieved)</span>
                <span className="report-summary-val">{formatINR(retrievedSalesSummary.averageOrderValue)}</span>
              </div>
            </div>

            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Sale Date</th>
                    <th>Sale ID</th>
                    <th className="text-right">Number of Items</th>
                    <th className="text-right">Total Sale Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {salesState.sales.map((sale) => (
                    <tr key={sale._id}>
                      <td className="cell-muted">{formatDateTime(sale.createdAt)}</td>
                      <td>
                        <span className="sku-chip" title={sale._id}>
                          {shortId(sale._id)}
                        </span>
                      </td>
                      <td className="text-right">
                        {formatNumber(Array.isArray(sale.items) ? sale.items.length : 0)}
                      </td>
                      <td className="text-right cell-strong">{formatINR(sale.totalAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* C. Inventory Report */}
      <section className="panel-card" aria-labelledby="inventory-report-title">
        <div className="panel-header products-toolbar-header">
          <div className="products-title-group">
            <h3 id="inventory-report-title" className="section-title">C. Inventory Report</h3>
            <span className="section-tag">Current Stock vs. Historical Movements</span>
          </div>
        </div>

        <div className="report-split-grid">
          <div className="report-subpanel">
            <div className="report-subpanel-header">
              <h4>Current Active Inventory</h4>
              <span className="report-subpanel-note">Snapshot of active catalog products</span>
            </div>

            {loading ? (
              <div className="state-box" role="status">
                <span className="spinner" aria-hidden="true" />
                <p>Loading product inventory...</p>
              </div>
            ) : errors.products ? (
              <div className="state-box state-box-error" role="alert">
                <p>{errors.products}</p>
              </div>
            ) : (
              <div className="report-metrics-list">
                <div className="report-metric-row">
                  <span>Active Product Count</span>
                  <strong>{formatNumber(currentInventorySummary.productCount)}</strong>
                </div>
                <div className="report-metric-row">
                  <span>Total Available Stock</span>
                  <strong>{formatNumber(currentInventorySummary.totalAvailableStock)}</strong>
                </div>
                <div className="report-metric-row">
                  <span>Products Below/At Minimum Stock</span>
                  <strong className={currentInventorySummary.belowMinimumCount > 0 ? 'text-warning' : ''}>
                    {formatNumber(currentInventorySummary.belowMinimumCount)}
                  </strong>
                </div>
                <div className="report-metric-row">
                  <span>Out-of-Stock Products (0 Qty)</span>
                  <strong className={currentInventorySummary.outOfStockCount > 0 ? 'text-danger' : ''}>
                    {formatNumber(currentInventorySummary.outOfStockCount)}
                  </strong>
                </div>
              </div>
            )}
          </div>

          <div className="report-subpanel">
            <div className="report-subpanel-header">
              <h4>Historical Inventory Movements</h4>
              <span className="report-subpanel-note">
                {loading
                  ? 'Loading...'
                  : `Computed from ${formatNumber(historyState.movements.length)} of ${formatNumber(historyState.totalRecords)} movement records`}
              </span>
            </div>

            {loading ? (
              <div className="state-box" role="status">
                <span className="spinner" aria-hidden="true" />
                <p>Loading movement history totals...</p>
              </div>
            ) : errors.history ? (
              <div className="state-box state-box-error" role="alert">
                <p>{errors.history}</p>
              </div>
            ) : historyState.movements.length === 0 ? (
              <div className="reserved-box">
                <p className="reserved-title">No Movement Records</p>
                <p className="reserved-copy">No historical inventory movements exist yet.</p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Movement Type</th>
                      <th className="text-right">Movements</th>
                      <th className="text-right">Total Units Moved</th>
                    </tr>
                  </thead>
                  <tbody>
                    {MOVEMENT_TYPE_ORDER.map((type) => (
                      <tr key={type}>
                        <td className="cell-strong">{MOVEMENT_LABELS[type]}</td>
                        <td className="text-right">
                          {formatNumber(movementTotalsByType[type]?.count || 0)}
                        </td>
                        <td className="text-right">
                          {formatNumber(movementTotalsByType[type]?.units || 0)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* D. Visual Analytics */}
      <section className="dashboard-section" aria-labelledby="visual-analytics-title">
        <div className="section-header">
          <h3 id="visual-analytics-title" className="section-title">D. Visual Analytics</h3>
          <span className="section-tag">Generated from actual API data</span>
        </div>

        <div className="reports-charts-grid">
          <article className="panel-card">
            <div className="panel-header">
              <h4 className="section-title">Sales Revenue by Date</h4>
              <span className="section-tag">
                {salesByDateChart.length} {salesByDateChart.length === 1 ? 'date' : 'dates'}
              </span>
            </div>
            {loading ? (
              <div className="state-box" role="status">
                <span className="spinner" aria-hidden="true" />
                <p>Building chart...</p>
              </div>
            ) : errors.sales ? (
              <div className="state-box state-box-error" role="alert">
                <p>{errors.sales}</p>
              </div>
            ) : (
              <HorizontalBarChart
                items={salesByDateChart}
                formatValue={formatINR}
                emptyTitle="No Sales Data to Plot"
                emptyCopy="Sales revenue by date will appear once completed sales are recorded."
              />
            )}
          </article>

          <article className="panel-card">
            <div className="panel-header">
              <h4 className="section-title">Movements by Type</h4>
              <span className="section-tag">
                {formatNumber(historyState.movements.length)} movements
              </span>
            </div>
            {loading ? (
              <div className="state-box" role="status">
                <span className="spinner" aria-hidden="true" />
                <p>Building chart...</p>
              </div>
            ) : errors.history ? (
              <div className="state-box state-box-error" role="alert">
                <p>{errors.history}</p>
              </div>
            ) : (
              <HorizontalBarChart
                items={movementCountsChart}
                formatValue={(val) => `${formatNumber(val)} events`}
                emptyTitle="No Movement Data to Plot"
                emptyCopy="Movement counts by type will appear once stock movements are recorded."
              />
            )}
          </article>

          <article className="panel-card">
            <div className="panel-header">
              <h4 className="section-title">Current Stock by Product</h4>
              <span className="section-tag">
                {formatNumber(products.length)} {products.length === 1 ? 'product' : 'products'}
              </span>
            </div>
            {loading ? (
              <div className="state-box" role="status">
                <span className="spinner" aria-hidden="true" />
                <p>Building chart...</p>
              </div>
            ) : errors.products ? (
              <div className="state-box state-box-error" role="alert">
                <p>{errors.products}</p>
              </div>
            ) : (
              <HorizontalBarChart
                items={stockByProductChart}
                formatValue={(val) => `${formatNumber(val)} units`}
                emptyTitle="No Active Products to Plot"
                emptyCopy="Current stock by product will appear once active products are available."
              />
            )}
          </article>
        </div>
      </section>
    </div>
  );
}

export default Reports;

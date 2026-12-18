import { Link } from 'react-router-dom';

const WORKSPACE_DETAILS = [
  { label: 'Application Name', value: 'StockWise' },
  { label: 'Application Type', value: 'Inventory Management System' },
  { label: 'Frontend', value: 'React + Vite' },
  { label: 'Backend', value: 'Node.js + Express' },
  { label: 'Database', value: 'MongoDB' },
];

const MAIN_MODULES = [
  {
    name: 'Dashboard',
    to: '/',
    description: 'Live inventory KPIs, low-stock overview, and recent activity feed.',
  },
  {
    name: 'Products',
    to: '/products',
    description: 'Product catalog CRUD, search, category filter, and SKU uniqueness.',
  },
  {
    name: 'Sales',
    to: '/sales',
    description: 'Multi-item sales recording, atomic stock deduction, and sales history.',
  },
  {
    name: 'Inventory',
    to: '/inventory',
    description: 'Stock-in entries, manual stock adjustments, and movement audit log.',
  },
  {
    name: 'Alerts',
    to: '/alerts',
    description: 'In-app low-stock and out-of-stock product monitoring.',
  },
  {
    name: 'Reports',
    to: '/reports',
    description: 'Business overview, sales report, inventory summary, and visual analytics.',
  },
];

function Settings() {
  return (
    <div className="settings-page">
      <section className="dashboard-intro-card">
        <div className="dashboard-intro-row">
          <div>
            <p className="dashboard-eyebrow">Workspace Overview</p>
            <h2 className="dashboard-heading">Workspace Information</h2>
            <p className="dashboard-description">
              Read-only system overview detailing the StockWise application architecture, technology stack, and active modules.
            </p>
          </div>
          <span className="section-tag">Read-Only</span>
        </div>
      </section>

      <section className="panel-card" aria-labelledby="workspace-specs-title">
        <div className="panel-header">
          <h3 id="workspace-specs-title" className="section-title">System Details</h3>
          <span className="section-tag">MERN Stack</span>
        </div>

        <dl className="workspace-info-grid">
          {WORKSPACE_DETAILS.map((item) => (
            <div key={item.label} className="workspace-info-card">
              <dt className="workspace-info-label">{item.label}</dt>
              <dd className="workspace-info-value">{item.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="panel-card" aria-labelledby="workspace-modules-title">
        <div className="panel-header">
          <h3 id="workspace-modules-title" className="section-title">Main Modules</h3>
          <span className="section-tag">{MAIN_MODULES.length} modules</span>
        </div>

        <div className="workspace-modules-grid">
          {MAIN_MODULES.map((mod) => (
            <Link key={mod.to} to={mod.to} className="workspace-module-card">
              <div className="workspace-module-header">
                <span className="workspace-module-name">{mod.name}</span>
                <span className="workspace-module-arrow" aria-hidden="true">&rarr;</span>
              </div>
              <p className="workspace-module-desc">{mod.description}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

export default Settings;

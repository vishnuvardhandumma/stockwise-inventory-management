function Navbar({
  pageTitle,
  searchQuery = '',
  onSearchChange,
  onSearchSubmit,
  onSearchClear,
  onNotificationsClick,
  isAlertsActive = false,
  onMenuToggle,
}) {
  const handleSubmit = (event) => {
    event.preventDefault();
    onSearchSubmit?.(searchQuery);
  };

  return (
    <header className="navbar">
      <div className="navbar-left">
        <button
          type="button"
          className="navbar-menu-btn"
          onClick={onMenuToggle}
          aria-label="Open navigation menu"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <line x1="4" x2="20" y1="6" y2="6" />
            <line x1="4" x2="20" y1="12" y2="12" />
            <line x1="4" x2="20" y1="18" y2="18" />
          </svg>
        </button>
        <h1 className="navbar-title">{pageTitle}</h1>
      </div>

      <div className="navbar-right">
        <form className="navbar-search" role="search" onSubmit={handleSubmit}>
          <span className="navbar-search-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
          </span>
          <input
            type="search"
            className="navbar-search-input"
            placeholder="Search products, SKU..."
            aria-label="Search products by name or SKU"
            value={searchQuery}
            onChange={(event) => onSearchChange?.(event.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              className="navbar-search-clear"
              onClick={onSearchClear}
              aria-label="Clear search"
              title="Clear search"
            >
              &times;
            </button>
          )}
        </form>

        <button
          type="button"
          className={`navbar-icon-btn ${isAlertsActive ? 'navbar-icon-btn-active' : ''}`}
          onClick={onNotificationsClick}
          aria-label="View low-stock alerts"
          title="View low-stock alerts"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
            <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
          </svg>
        </button>

        <div className="navbar-profile" aria-label="User profile">
          <span className="navbar-avatar" aria-hidden="true">
            SW
          </span>
          <div className="navbar-user-info">
            <span className="navbar-user-name">Store Admin</span>
            <span className="navbar-user-role">Workspace Owner</span>
          </div>
        </div>
      </div>
    </header>
  );
}

export default Navbar;

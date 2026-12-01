import { SlidersHorizontal, X } from "lucide-react";

export default function InternshipFilters({
  filters,
  setFilters,
  clearFilters
}) {
  const updateFilter = (key, value) => {
    setFilters((previous) => ({
      ...previous,
      [key]: value
    }));
  };

  return (
    <aside className="internship-filter-panel">
      <div className="filter-heading">
        <div>
          <SlidersHorizontal size={18} />
          <h3>Filters</h3>
        </div>

        <button onClick={clearFilters}>
          Reset
        </button>
      </div>

      <div className="filter-group">
        <label htmlFor="filter-location">Location</label>

        <select
          id="filter-location"
          value={filters.location}
          onChange={(e) => updateFilter("location", e.target.value)}
        >
          <option value="All">All Locations</option>
          <option value="Hyderabad">Hyderabad</option>
          <option value="Bangalore">Bangalore</option>
          <option value="Chennai">Chennai</option>
          <option value="Pune">Pune</option>
          <option value="Mumbai">Mumbai</option>
        </select>
      </div>

      <div className="filter-group">
        <label htmlFor="filter-mode">Work Mode</label>

        <select
          id="filter-mode"
          value={filters.mode}
          onChange={(e) => updateFilter("mode", e.target.value)}
        >
          <option value="All">All Work Modes</option>
          <option value="Remote">Remote</option>
          <option value="Hybrid">Hybrid</option>
          <option value="On-site">On-site</option>
        </select>
      </div>

      <div className="filter-group">
        <label htmlFor="filter-category">Category</label>

        <select
          id="filter-category"
          value={filters.category}
          onChange={(e) => updateFilter("category", e.target.value)}
        >
          <option value="All">All Categories</option>
          <option value="Software Development">Software Development</option>
          <option value="Data Science">Data Science</option>
          <option value="Web Development">Web Development</option>
          <option value="Artificial Intelligence">Artificial Intelligence</option>
          <option value="Cloud Computing">Cloud Computing</option>
          <option value="Business Analytics">Business Analytics</option>
        </select>
      </div>

      <div className="filter-group">
        <label htmlFor="filter-type">Internship Type</label>

        <select
          id="filter-type"
          value={filters.type}
          onChange={(e) => updateFilter("type", e.target.value)}
        >
          <option value="All">All Types</option>
          <option value="Full-time">Full-time</option>
          <option value="Part-time">Part-time</option>
        </select>
      </div>

      <div className="filter-group">
        <label htmlFor="filter-stipend">
          Minimum Monthly Stipend
        </label>

        <select
          id="filter-stipend"
          value={filters.minStipend}
          onChange={(e) => updateFilter("minStipend", Number(e.target.value))}
        >
          <option value={0}>Any Stipend</option>
          <option value={10000}>₹10,000+</option>
          <option value={15000}>₹15,000+</option>
          <option value={20000}>₹20,000+</option>
        </select>
      </div>

      <div className="filter-group">
        <label htmlFor="filter-match">
          Minimum Match Score
        </label>

        <select
          id="filter-match"
          value={filters.minMatch}
          onChange={(e) => updateFilter("minMatch", Number(e.target.value))}
        >
          <option value={0}>Any Match</option>
          <option value={70}>70%+</option>
          <option value={80}>80%+</option>
          <option value={90}>90%+</option>
        </select>
      </div>

      <button className="clear-filter-button" onClick={clearFilters}>
        <X size={15} />
        Clear All Filters
      </button>
    </aside>
  );
}
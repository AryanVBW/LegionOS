import React from "react";
import { ChevronDown, Star } from "lucide-react";
import { MCPStoreFilters, MCP_CATEGORIES, MCPCategory } from "../../types/mcp";

interface MCPFiltersProps {
  filters: MCPStoreFilters;
  onChange: (filters: MCPStoreFilters) => void;
}

const MCPFilters: React.FC<MCPFiltersProps> = ({ filters, onChange }) => {
  return (
    <div className="space-y-3 p-3 bg-white/5 rounded-lg border border-white/10">
      {/* Category */}
      <div>
        <label className="text-xs font-medium text-white/70 mb-1 block">Category</label>
        <select
          value={filters.category}
          onChange={(e) => onChange({ ...filters, category: e.target.value as MCPCategory | 'all' })}
          className="w-full px-2 py-1.5 bg-black/40 border border-white/15 rounded-md text-white text-xs focus:outline-none focus:ring-2 focus:ring-purple-500/50"
        >
          <option value="all">All Categories</option>
          {MCP_CATEGORIES.map(cat => (
            <option key={cat.value} value={cat.value}>{cat.icon} {cat.label}</option>
          ))}
        </select>
      </div>

      {/* Sort */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-xs font-medium text-white/70 mb-1 block">Sort By</label>
          <select
            value={filters.sortBy}
            onChange={(e) => onChange({ ...filters, sortBy: e.target.value as MCPStoreFilters['sortBy'] })}
            className="w-full px-2 py-1.5 bg-black/40 border border-white/15 rounded-md text-white text-xs focus:outline-none focus:ring-2 focus:ring-purple-500/50"
          >
            <option value="downloads">Downloads</option>
            <option value="rating">Rating</option>
            <option value="name">Name</option>
            <option value="lastUpdated">Last Updated</option>
            <option value="createdAt">Newest</option>
          </select>
        </div>
        <div>
          <label className="text-xs font-medium text-white/70 mb-1 block">Order</label>
          <select
            value={filters.sortOrder}
            onChange={(e) => onChange({ ...filters, sortOrder: e.target.value as 'asc' | 'desc' })}
            className="w-full px-2 py-1.5 bg-black/40 border border-white/15 rounded-md text-white text-xs focus:outline-none focus:ring-2 focus:ring-purple-500/50"
          >
            <option value="desc">Descending</option>
            <option value="asc">Ascending</option>
          </select>
        </div>
      </div>

      {/* Transport Type */}
      <div>
        <label className="text-xs font-medium text-white/70 mb-1 block">Transport</label>
        <select
          value={filters.transportType}
          onChange={(e) => onChange({ ...filters, transportType: e.target.value as MCPStoreFilters['transportType'] })}
          className="w-full px-2 py-1.5 bg-black/40 border border-white/15 rounded-md text-white text-xs focus:outline-none focus:ring-2 focus:ring-purple-500/50"
        >
          <option value="all">All Transports</option>
          <option value="stdio">stdio</option>
          <option value="http">HTTP</option>
          <option value="streamable-http">Streamable HTTP</option>
        </select>
      </div>

      {/* Min Rating */}
      <div>
        <label className="text-xs font-medium text-white/70 mb-1 block">Minimum Rating</label>
        <div className="flex items-center gap-2">
          {[0, 3, 3.5, 4, 4.5].map(rating => (
            <button
              key={rating}
              onClick={() => onChange({ ...filters, minRating: rating })}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs transition-colors ${
                filters.minRating === rating
                  ? 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/50'
                  : 'bg-white/5 text-white/60 border border-white/10 hover:bg-white/10'
              }`}
            >
              {rating === 0 ? 'Any' : (
                <>
                  <Star className="w-3 h-3" />
                  {rating}+
                </>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Toggles */}
      <div className="flex flex-wrap gap-2">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={filters.showVerified}
            onChange={(e) => onChange({ ...filters, showVerified: e.target.checked })}
            className="w-3.5 h-3.5 rounded border-white/30 bg-white/10 text-purple-500 focus:ring-purple-500/50"
          />
          <span className="text-xs text-white/70">Verified Only</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={filters.showFeatured}
            onChange={(e) => onChange({ ...filters, showFeatured: e.target.checked })}
            className="w-3.5 h-3.5 rounded border-white/30 bg-white/10 text-purple-500 focus:ring-purple-500/50"
          />
          <span className="text-xs text-white/70">Featured Only</span>
        </label>
      </div>

      {/* Clear Filters */}
      <button
        onClick={() => onChange({
          search: filters.search,
          category: 'all',
          tags: [],
          sortBy: 'downloads',
          sortOrder: 'desc',
          showInstalled: false,
          showVerified: false,
          showFeatured: false,
          transportType: 'all',
          minRating: 0,
        })}
        className="w-full py-1.5 text-xs text-white/50 hover:text-white/70 transition-colors"
      >
        Reset Filters
      </button>
    </div>
  );
};

export default MCPFilters;

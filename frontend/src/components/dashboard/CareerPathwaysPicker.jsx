import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_CAREER_PATHWAY_OPTIONS,
  ALL_CAREER_PATHWAYS_BY_PROGRAM
} from '../../data/programsData';

/**
 * Searchable multi-select dropdown & tag picker for program Target Career Pathways.
 * Groups all cataloged roles by SOP track, highlights matches for the current program,
 * and allows adding custom roles when needed.
 */
const CareerPathwaysPicker = ({ programName = '', value = [], onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [customInput, setCustomInput] = useState('');
  const containerRef = useRef(null);

  const selectedList = useMemo(() => {
    const raw = Array.isArray(value) ? value : [];
    return Array.from(new Set(raw.map((s) => String(s).trim()).filter(Boolean)));
  }, [value]);

  const selectedSet = useMemo(() => new Set(selectedList.map((s) => s.toLowerCase())), [selectedList]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isOpen]);

  const cleanProgName = programName.trim().toUpperCase();

  const matchedGroup = useMemo(() => {
    if (!cleanProgName) return null;
    return (
      ALL_CAREER_PATHWAYS_BY_PROGRAM.find(
        (g) => g.programName.trim().toUpperCase() === cleanProgName
      ) ||
      ALL_CAREER_PATHWAYS_BY_PROGRAM.find(
        (g) =>
          cleanProgName.includes(g.programName.trim().toUpperCase()) ||
          g.programName.trim().toUpperCase().includes(cleanProgName)
      ) ||
      null
    );
  }, [cleanProgName]);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const groups = [...ALL_CAREER_PATHWAYS_BY_PROGRAM];

    // Sort so the matching program group appears right at the top
    if (matchedGroup) {
      groups.sort((a, b) => {
        if (a.programName === matchedGroup.programName) return -1;
        if (b.programName === matchedGroup.programName) return 1;
        return a.programName.localeCompare(b.programName);
      });
    }

    return groups
      .map((group) => {
        const isMatched = matchedGroup && group.programName === matchedGroup.programName;
        if (!q) {
          return { ...group, isMatched, filteredCareers: group.careers };
        }
        const progMatchesQuery =
          group.programName.toLowerCase().includes(q) ||
          group.categoryLabel.toLowerCase().includes(q);
        const filteredCareers = progMatchesQuery
          ? group.careers
          : group.careers.filter((career) => career.toLowerCase().includes(q));
        return { ...group, isMatched, filteredCareers };
      })
      .filter((group) => group.filteredCareers.length > 0);
  }, [matchedGroup, searchQuery]);

  const toggleCareer = (careerTitle) => {
    const clean = careerTitle.trim();
    if (!clean) return;
    if (selectedSet.has(clean.toLowerCase())) {
      onChange(selectedList.filter((item) => item.toLowerCase() !== clean.toLowerCase()));
    } else {
      onChange([...selectedList, clean]);
    }
  };

  const addManyCareers = (careersToAdd) => {
    const existingLower = new Set(selectedList.map((s) => s.toLowerCase()));
    const additions = careersToAdd
      .map((s) => String(s).trim())
      .filter((s) => s && !existingLower.has(s.toLowerCase()));
    if (additions.length > 0) {
      onChange([...selectedList, ...additions]);
    }
  };

  const handleAddCustom = (rawText) => {
    const parsed = String(rawText || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parsed.length === 0) return;
    addManyCareers(parsed);
    setCustomInput('');
    setSearchQuery('');
  };

  const trimmedSearch = searchQuery.trim();
  const canCreateFromSearch =
    trimmedSearch.length > 1 &&
    !ALL_CAREER_PATHWAY_OPTIONS.some((opt) => opt.toLowerCase() === trimmedSearch.toLowerCase()) &&
    !selectedSet.has(trimmedSearch.toLowerCase());

  return (
    <div className="mt-3" ref={containerRef}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
        <label className="form-label fw-bold text-secondary mb-0 d-flex align-items-center gap-2">
          <span>Target Career Pathways (Alumni Employment Outcomes)</span>
          <span
            className="badge rounded-pill"
            style={{
              backgroundColor: selectedList.length > 0 ? '#fef2f2' : '#f1f5f9',
              color: selectedList.length > 0 ? '#881313' : '#475569',
              border: `1px solid ${selectedList.length > 0 ? '#fecaca' : '#cbd5e1'}`,
              fontSize: '0.72rem'
            }}
          >
            {selectedList.length} selected
          </span>
        </label>

        <div className="d-flex align-items-center gap-2">
          {matchedGroup && (
            <button
              type="button"
              className="btn btn-xs btn-outline-danger rounded-pill fw-semibold px-2.5 py-1 chip-compact-btn"
              style={{ fontSize: '0.72rem', borderColor: '#881313', color: '#881313' }}
              onClick={() => addManyCareers(matchedGroup.careers)}
              title={`Add all suggested roles for ${matchedGroup.programName}`}
            >
              <i className="bi bi-stars me-1"></i>
              Add {matchedGroup.careers.length} Suggested
            </button>
          )}
          {selectedList.length > 0 && (
            <button
              type="button"
              className="btn btn-link btn-sm text-decoration-none text-muted p-0 chip-compact-btn"
              style={{ fontSize: '0.74rem' }}
              onClick={() => onChange([])}
            >
              Clear all
            </button>
          )}
        </div>
      </div>

      {/* Selected Career Tags Preview */}
      <div
        className="p-2 rounded-3 mb-2 d-flex flex-wrap gap-1.5 align-items-center"
        style={{
          backgroundColor: '#f8fafc',
          border: '1px solid #e2e8f0',
          minHeight: '42px'
        }}
      >
        {selectedList.length === 0 ? (
          <span className="text-muted small px-1">
            No career tags chosen yet. Open the dropdown below to select from{' '}
            {ALL_CAREER_PATHWAY_OPTIONS.length}+ catalog jobs or add a custom role.
          </span>
        ) : (
          selectedList.map((career) => (
            <span
              key={career}
              className="d-inline-flex align-items-center gap-1.5 px-2.5 py-1 rounded-pill fw-medium"
              style={{
                backgroundColor: '#ffffff',
                color: '#1e293b',
                border: '1px solid #cbd5e1',
                fontSize: '0.78rem'
              }}
            >
              <span>{career}</span>
              <button
                type="button"
                className="border-0 bg-transparent p-0 d-inline-flex align-items-center justify-content-center text-secondary chip-compact-btn"
                style={{ width: '16px', height: '16px', lineHeight: 1, cursor: 'pointer' }}
                onClick={() => toggleCareer(career)}
                aria-label={`Remove ${career}`}
                title={`Remove ${career}`}
              >
                <i className="bi bi-x" style={{ fontSize: '0.95rem' }}></i>
              </button>
            </span>
          ))
        )}
      </div>

      {/* Dropdown Trigger + Quick Custom Add */}
      <div className="row g-2 align-items-stretch">
        <div className="col-md-7 position-relative">
          <button
            type="button"
            className="form-select text-start d-flex align-items-center justify-content-between"
            aria-expanded={isOpen}
            aria-haspopup="listbox"
            onClick={() => setIsOpen((prev) => !prev)}
            style={{
              backgroundColor: '#ffffff',
              color: '#1e293b',
              borderColor: isOpen ? '#881313' : '#ced4da',
              boxShadow: isOpen ? '0 0 0 0.15rem rgba(136, 19, 19, 0.15)' : 'none'
            }}
          >
            <span className="text-truncate">
              <i className="bi bi-briefcase me-2" style={{ color: '#881313' }}></i>
              Browse &amp; Select Job Outcomes ({ALL_CAREER_PATHWAY_OPTIONS.length} roles across{' '}
              {ALL_CAREER_PATHWAYS_BY_PROGRAM.length} programs)
            </span>
          </button>

          {isOpen && (
            <div
              className="position-absolute start-0 end-0 mt-1 rounded-3 shadow-lg bg-white border overflow-hidden"
              style={{ zIndex: 1060, borderColor: '#cbd5e1' }}
              role="listbox"
              aria-multiselectable="true"
            >
              <div className="p-2 border-bottom bg-light">
                <div className="input-group input-group-sm">
                  <span className="input-group-text bg-white border-end-0 text-muted">
                    <i className="bi bi-search"></i>
                  </span>
                  <input
                    type="text"
                    className="form-control border-start-0"
                    placeholder="Search jobs or program tracks (e.g. Pastry, CAD, EMT)..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && canCreateFromSearch) {
                        e.preventDefault();
                        handleAddCustom(trimmedSearch);
                      }
                    }}
                    autoFocus
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="btn btn-outline-secondary chip-compact-btn"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                    >
                      <i className="bi bi-x"></i>
                    </button>
                  )}
                </div>
              </div>

              <div style={{ maxHeight: '260px', overflowY: 'auto' }}>
                {filteredGroups.length === 0 && !canCreateFromSearch ? (
                  <div className="p-3 text-center text-muted small">
                    No matching job titles found.
                  </div>
                ) : (
                  filteredGroups.map((group) => (
                    <div key={group.programName}>
                      <div
                        className="px-3 py-1.5 d-flex justify-content-between align-items-center fw-bold text-uppercase border-bottom"
                        style={{
                          fontSize: '0.68rem',
                          letterSpacing: '0.04em',
                          backgroundColor: group.isMatched ? '#fef2f2' : '#f8fafc',
                          color: group.isMatched ? '#881313' : '#475569'
                        }}
                      >
                        <span className="text-truncate me-2">
                          {group.isMatched ? `Suggested for ${group.programName}` : group.programName}
                        </span>
                        <button
                          type="button"
                          className="btn btn-link btn-sm p-0 text-decoration-none fw-bold chip-compact-btn"
                          style={{
                            fontSize: '0.68rem',
                            color: group.isMatched ? '#881313' : '#0d6efd'
                          }}
                          onClick={() => addManyCareers(group.filteredCareers)}
                        >
                          + All ({group.filteredCareers.length})
                        </button>
                      </div>

                      {group.filteredCareers.map((career) => {
                        const isChecked = selectedSet.has(career.toLowerCase());
                        return (
                          <button
                            key={`${group.programName}-${career}`}
                            type="button"
                            className="w-100 border-0 text-start px-3 py-2 d-flex align-items-center justify-content-between chip-compact-btn"
                            style={{
                              backgroundColor: isChecked ? '#fffbeb' : '#ffffff',
                              color: '#1e293b',
                              fontSize: '0.84rem',
                              borderBottom: '1px solid #f1f5f9',
                              cursor: 'pointer'
                            }}
                            onClick={() => toggleCareer(career)}
                          >
                            <span className="d-flex align-items-center gap-2">
                              <i
                                className={`bi ${
                                  isChecked ? 'bi-check-square-fill' : 'bi-square text-muted'
                                }`}
                                style={{ color: isChecked ? '#881313' : undefined }}
                              ></i>
                              <span className={isChecked ? 'fw-semibold' : ''}>{career}</span>
                            </span>
                            <small className="text-muted" style={{ fontSize: '0.7rem' }}>
                              {group.categoryLabel}
                            </small>
                          </button>
                        );
                      })}
                    </div>
                  ))
                )}

                {canCreateFromSearch && (
                  <button
                    type="button"
                    className="w-100 border-0 border-top text-start px-3 py-2 bg-light text-primary fw-semibold d-flex align-items-center gap-2 chip-compact-btn"
                    style={{ fontSize: '0.83rem' }}
                    onClick={() => handleAddCustom(trimmedSearch)}
                  >
                    <i className="bi bi-plus-circle-fill"></i>
                    <span>Add custom job: &ldquo;{trimmedSearch}&rdquo;</span>
                  </button>
                )}
              </div>

              <div className="p-2 border-top bg-light d-flex justify-content-between align-items-center">
                <small className="text-muted" style={{ fontSize: '0.72rem' }}>
                  Click roles to toggle multiple tags
                </small>
                <button
                  type="button"
                  className="btn btn-sm fw-semibold px-3 py-1 chip-compact-btn"
                  style={{ backgroundColor: '#881313', color: '#ffffff', fontSize: '0.76rem' }}
                  onClick={() => setIsOpen(false)}
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="col-md-5">
          <div className="input-group">
            <input
              type="text"
              className="form-control"
              placeholder="Or add custom job..."
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && customInput.trim()) {
                  e.preventDefault();
                  handleAddCustom(customInput);
                }
              }}
            />
            <button
              type="button"
              className="btn btn-outline-secondary fw-semibold"
              disabled={!customInput.trim()}
              onClick={() => handleAddCustom(customInput)}
            >
              Add
            </button>
          </div>
        </div>
      </div>

      <div className="form-text small text-muted">
        Renders as career tags inside the landing program inspection modal and powers similarity discovery.
      </div>
    </div>
  );
};

export default CareerPathwaysPicker;


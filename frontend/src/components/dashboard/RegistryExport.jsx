import { useEffect, useId, useRef, useState } from 'react';

export default function RegistryExport({ exporting, onExport }) {
  const [open, setOpen] = useState(false);
  const groupRef = useRef(null);
  const toggleRef = useRef(null);
  const optionsId = useId();

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event) => {
      if (!groupRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  const exportFormat = (format) => {
    if (open) toggleRef.current?.focus();
    setOpen(false);
    onExport(format);
  };

  return (
    <div
      ref={groupRef}
      className="btn-group flex-fill registry-export"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') {
          event.preventDefault();
          setOpen(false);
          toggleRef.current?.focus();
        }
      }}
    >
      <button
        type="button"
        onClick={() => exportFormat('xlsx')}
        disabled={exporting}
        className="btn btn-sm btn-outline-primary fw-semibold d-inline-flex align-items-center justify-content-center"
        title="Download Excel registry and accreditation summary"
      >
        {exporting ? (
          <><span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />Exporting…</>
        ) : (
          <><i className="bi bi-file-earmark-excel-fill text-success me-2" aria-hidden="true" />Export</>
        )}
      </button>
      <button
        ref={toggleRef}
        type="button"
        className="btn btn-sm btn-outline-primary dropdown-toggle dropdown-toggle-split px-2"
        onClick={() => setOpen(!open)}
        aria-label="Choose export format"
        aria-expanded={open}
        aria-controls={open ? optionsId : undefined}
      />
      {open && (
        <div
          id={optionsId}
          className="dropdown-menu registry-export-options show shadow-lg border-0 py-2 mt-1 top-100 end-0"
        >
          <button type="button" className="dropdown-item d-flex align-items-center gap-2 py-2" onClick={() => exportFormat('xlsx')} disabled={exporting}>
            <i className="bi bi-file-earmark-spreadsheet-fill text-success fs-5" aria-hidden="true" />
            <span>
              <span className="fw-semibold d-block">Excel Workbook (.xlsx)</span>
              <small className="text-muted d-block">Registry + Accreditation Summary</small>
            </span>
          </button>
          <button type="button" className="dropdown-item d-flex align-items-center gap-2 py-2" onClick={() => exportFormat('csv')} disabled={exporting}>
            <i className="bi bi-filetype-csv text-primary fs-5" aria-hidden="true" />
            <span>
              <span className="fw-semibold d-block">Comma-Separated (.csv)</span>
              <small className="text-muted d-block">Filtered Registry rows only</small>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}

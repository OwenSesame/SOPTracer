import { useEffect, useRef } from 'react';

export function ImportDateNotice({ missingDates }) {
  if (!missingDates || (!missingDates.birthday && !missingDates.graduationYear)) return null;
  return (
    <p className="alert alert-warning small">
      Missing or unreadable dates will stay blank. Birthdays affected: {missingDates.birthday}.
      {' '}Graduation years affected: {missingDates.graduationYear}.
    </p>
  );
}

export default function ImportPreview({ preview, onCancel, onConfirm }) {
  const dialog = useRef(null);
  useEffect(() => {
    if (preview) dialog.current.showModal();
    else dialog.current.close();
  }, [preview]);

  return (
    <dialog ref={dialog} className="rounded-3 border-0 shadow p-4" aria-labelledby="import-preview-title"
      onCancel={event => { event.preventDefault(); onCancel(); }}>
      <h5 id="import-preview-title">Review import</h5>
      {preview && (
        <>
          <p className="mb-2 text-break">{preview.file.name}</p>
          <ul className="mb-3">
            <li>{preview.knownRowsCount} rows with recognized programs</li>
            <li>{preview.skippedInvalidRows} rows missing required information</li>
          </ul>
          <ImportDateNotice missingDates={preview.missingDates} />
          <p>Existing alumni and program entries may be skipped.</p>
          <div className="d-flex flex-wrap justify-content-end gap-2">
            <button type="button" className="btn btn-outline-secondary" onClick={onCancel} autoFocus>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={onConfirm}>Confirm import</button>
          </div>
        </>
      )}
    </dialog>
  );
}

import React, { useState } from 'react';
import api from '../api';
import { LISTING_LOCKED_REASON } from '../utils/listingManage';

/**
 * Reusable inline delete button + confirmation step for listing owners.
 */
const ListingDeleteControl = ({
  itemId,
  itemTitle,
  locked = false,
  compact = false,
  onDeleted,
  onError,
}) => {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [localError, setLocalError] = useState('');

  const triggerLabel = compact ? 'Delete' : 'Delete listing';
  const confirmLabel = compact ? 'Confirm' : 'Confirm delete';

  const handleConfirm = async () => {
    setDeleting(true);
    setLocalError('');
    try {
      await api.delete(`/items/${itemId}`);
      setConfirming(false);
      if (onDeleted) {
        await onDeleted();
      }
    } catch (err) {
      const message =
        err.response?.data?.message || 'Could not delete this listing right now.';
      setLocalError(message);
      if (onError) {
        onError(message);
      }
    } finally {
      setDeleting(false);
    }
  };

  if (locked) {
    return (
      <button
        type="button"
        className={compact ? 'dash-rack-action-btn' : 'detail-btn detail-btn-danger'}
        disabled
        title={LISTING_LOCKED_REASON}
      >
        {triggerLabel}
      </button>
    );
  }

  return (
    <div className={compact ? 'dash-rack-delete-wrap' : 'detail-delete-wrap'}>
      {!confirming ? (
        <button
          type="button"
          className={compact ? 'dash-rack-action-btn dash-rack-action-danger' : 'detail-btn detail-btn-danger'}
          onClick={() => {
            setLocalError('');
            setConfirming(true);
          }}
        >
          {triggerLabel}
        </button>
      ) : (
        <div
          className={compact ? 'dash-rack-confirm' : 'detail-delete-confirm'}
          role="group"
          aria-label={`Confirm delete ${itemTitle || 'listing'}`}
        >
          {!compact && (
            <p className="detail-delete-prompt">
              Delete this listing permanently? This cannot be undone.
            </p>
          )}
          <div className={compact ? 'dash-rack-confirm-btns' : 'detail-delete-confirm-btns'}>
            <button
              type="button"
              className={compact ? 'dash-rack-action-btn dash-rack-action-danger-solid' : 'detail-btn detail-btn-danger-solid'}
              onClick={handleConfirm}
              disabled={deleting}
            >
              {deleting ? 'Deleting...' : confirmLabel}
            </button>
            <button
              type="button"
              className={compact ? 'dash-rack-action-btn' : 'detail-btn detail-btn-secondary'}
              onClick={() => {
                setConfirming(false);
                setLocalError('');
              }}
              disabled={deleting}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {!onError && localError && (
        <p role="alert" className="detail-inline-error">
          {localError}
        </p>
      )}
    </div>
  );
};

export default ListingDeleteControl;

/**
 * Statuses for which a listing owner may edit or delete their item.
 * Mirrors EDITABLE_ITEM_STATUSES / DELETABLE_ITEM_STATUSES in backend itemService.js.
 */
export const MANAGEABLE_LISTING_STATUSES = new Set([
  'pending',
  'approved',
  'rejected',
  'available',
]);

export const LISTING_LOCKED_REASON =
  'This listing is part of a swap or already claimed and cannot be edited or deleted.';

export const LISTING_LOCKED_SHORT = 'Locked (in swap or claimed)';

/**
 * Returns true when the listing owner can edit or delete the item.
 * @param {string} status item status
 * @returns {boolean}
 */
export const canManageListing = (status) => MANAGEABLE_LISTING_STATUSES.has(status);

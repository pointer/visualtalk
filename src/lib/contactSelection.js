/**
 * Selection and filtering rules for the saved-contacts list.
 *
 * Kept pure (and outside the component) because the fiddly cases are the ones
 * that break silently: "Select all" must obey the filter the user typed and
 * must never reach past it, clearing must not touch off-screen picks, and a
 * selection captured before a delete has to survive the list shrinking.
 * `SavedContacts.jsx` is then only wiring, and `contactSelection.test.js` pins
 * the behaviour with no DOM.
 */

/**
 * Rows matching a free-text query across name, email and phone.
 * An empty or whitespace-only query matches everything.
 * @param {{name?: string, email?: string, phone?: string}[]} rows
 * @param {string} query
 * @returns {typeof rows} A new array (never the input) when filtering.
 */
export function filterRows(rows, query) {
    const needle = String(query || "").trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((row) =>
        [row.name, row.email, row.phone].some((field) =>
            String(field || "").toLowerCase().includes(needle),
        ),
    );
}

/** True when `selected` holds `id`. */
export function isSelected(selected, id) {
    return selected.includes(id);
}

/** True when every id in `ids` is selected; an empty `ids` is never "all". */
export function isEverySelected(selected, ids) {
    return ids.length > 0 && ids.every((id) => selected.includes(id));
}

/** True when at least one id in `ids` is selected (drives the indeterminate box). */
export function isAnySelected(selected, ids) {
    return ids.some((id) => selected.includes(id));
}

/**
 * Toggle one id, keeping the existing order (new picks are appended, so the
 * invitation list follows the order the user ticked things in).
 * @returns {string[]} A new array.
 */
export function toggleId(selected, id) {
    return selected.includes(id) ? selected.filter((tick) => tick !== id) : [...selected, id];
}

/**
 * Header check-box behaviour: select every listed id, or — when they are all
 * already selected — clear just those and leave other picks alone.
 * @param {string[]} selected
 * @param {string[]} ids The selectable ids currently on screen.
 * @returns {string[]} A new array.
 */
export function toggleAll(selected, ids) {
    if (isEverySelected(selected, ids)) {
        return selected.filter((id) => !ids.includes(id));
    }
    const next = [...selected];
    for (const id of ids) if (!next.includes(id)) next.push(id);
    return next;
}

/**
 * Drop ids whose row is gone (deleted, or an ad-hoc row that was promoted),
 * preserving the remaining order. Used after every mutation so a stale
 * selection can never be reported upward or acted on.
 * @param {string[]} selected
 * @param {{id: string}[]} rows
 * @returns {string[]} A new array.
 */
export function pruneSelection(selected, rows) {
    return selected.filter((id) => rows.some((row) => row.id === id));
}

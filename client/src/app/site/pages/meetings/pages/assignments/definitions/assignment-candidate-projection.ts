/**
 * Projection type for a single candidacy.
 *
 * The content object of such a projection is the assignment itself, the candidacy is
 * selected via the projection option `assignment_candidate_id`. That way the current list of
 * speakers stays the one of the election and no change of the data model is needed.
 */
export const ASSIGNMENT_CANDIDATE_PROJECTION_TYPE = `assignment_candidate`;

import { Pipe, PipeTransform } from '@angular/core';

import { ProjectionBuildDescriptor } from '../../../view-models/projection-build-descriptor';
import { ASSIGNMENT_CANDIDATE_PROJECTION_TYPE } from '../definitions/assignment-candidate-projection';
import { ViewAssignment } from '../view-models/view-assignment';
import { ViewAssignmentCandidate } from '../view-models/view-assignment-candidate';

/**
 * Projects the election with the slide of a single candidacy. See ASSIGNMENT_CANDIDATE_PROJECTION_TYPE.
 *
 * Every change of the election creates a new view model and thereby a new descriptor. The projector
 * button needs that: type and options of a new projection arrive with the election, possibly after the
 * projector update, and the button only re-checks on a new object.
 */
@Pipe({
    name: `candidacyProjection`
})
export class CandidacyProjectionPipe implements PipeTransform {
    public transform(candidate: ViewAssignmentCandidate, assignment: ViewAssignment): ProjectionBuildDescriptor {
        return {
            ...assignment.getProjectionBuildDescriptor(),
            type: ASSIGNMENT_CANDIDATE_PROJECTION_TYPE,
            options: { assignment_candidate_id: candidate.id },
            getDialogTitle: () => candidate.getTitle()
        };
    }
}

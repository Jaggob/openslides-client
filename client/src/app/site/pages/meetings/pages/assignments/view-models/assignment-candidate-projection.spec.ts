// Loaded first to resolve a circular import, otherwise this file fails when it runs on its own
import '@app/site/services/operator.service';

import { Assignment } from '@app/domain/models/assignments/assignment';
import { AssignmentCandidate } from '@app/domain/models/assignments/assignment-candidate';
import { Projection } from '@app/domain/models/projector/projection';
import { PROJECTIONDEFAULT } from '@app/domain/models/projector/projection-default';
import { ProjectorAction } from '@app/gateways/repositories/projectors/projector.action';
import { ProjectorRepositoryService } from '@app/gateways/repositories/projectors/projector-repository.service';

import { ProjectionBuildDescriptor } from '../../../view-models/projection-build-descriptor';
import { ViewProjection } from '../../projectors/view-models/view-projection';
import { ASSIGNMENT_CANDIDATE_PROJECTION_TYPE } from '../definitions/assignment-candidate-projection';
import { CandidacyProjectionPipe } from '../pipes/candidacy-projection.pipe';
import { ViewAssignment } from './view-assignment';
import { ViewAssignmentCandidate } from './view-assignment-candidate';

/**
 * Mimics the proxy of the repositories: model fields and the given extras (relations,
 * getTitle) are readable on the view model.
 */
function createViewModel<V extends object>(viewModel: V, model: object, extras: Record<string, unknown> = {}): V {
    return new Proxy(viewModel, {
        get: (target, property, receiver): unknown => {
            if (typeof property === `string` && property in extras) {
                return extras[property];
            }
            if (property in target) {
                return Reflect.get(target, property, receiver);
            }
            return (model as Record<string | symbol, unknown>)[property];
        }
    });
}

describe(`assignment candidate projection`, () => {
    const assignmentModel = new Assignment({ id: 4, title: `Vorstand`, sequential_number: 2, meeting_id: 1 });
    const assignment = createViewModel(new ViewAssignment(assignmentModel), assignmentModel, {
        getTitle: () => `Vorstand`
    });

    function createCandidate(id: number, name: string, withUser = true): ViewAssignmentCandidate {
        const model = new AssignmentCandidate({ id, assignment_id: 4, meeting_user_id: 10 + id, meeting_id: 1 });
        return createViewModel(new ViewAssignmentCandidate(model), model, {
            user: withUser ? { id: 20 + id } : undefined,
            getTitle: () => name,
            getVerboseName: () => `Candidate`
        });
    }

    const erika = createCandidate(1, `Erika Mustermann`);
    const max = createCandidate(2, `Max Mustermann`);
    const describeCandidacy = (candidate: ViewAssignmentCandidate): ProjectionBuildDescriptor =>
        new CandidacyProjectionPipe().transform(candidate, assignment);

    function createProjection(fields: Partial<Projection>): ViewProjection {
        const model = new Projection({ id: 7, meeting_id: 1, content_object_id: `assignment/4`, ...fields });
        return createViewModel(new ViewProjection(model), model);
    }

    it(`builds a descriptor that projects the election with the candidacy as option`, () => {
        const descriptor = describeCandidacy(erika);
        expect(descriptor.content_object_id).toBe(`assignment/4`);
        expect(descriptor.type).toBe(ASSIGNMENT_CANDIDATE_PROJECTION_TYPE);
        expect(descriptor.options).toEqual({ assignment_candidate_id: 1 });
        expect(descriptor.projectionDefault).toBe(PROJECTIONDEFAULT.assignment);
        expect(descriptor.getDialogTitle!()).toBe(`Erika Mustermann`);
    });

    it(`only matches the projection of the same candidacy`, () => {
        const projection = createProjection({
            type: ASSIGNMENT_CANDIDATE_PROJECTION_TYPE,
            options: { assignment_candidate_id: 1 }
        });
        expect(projection.isEqualToDescriptor(describeCandidacy(erika))).toBe(true);
        expect(projection.isEqualToDescriptor(describeCandidacy(max))).toBe(false);
    });

    it(`keeps matching descriptors without options as before`, () => {
        const projection = createProjection({ options: { single_votes: true } });
        const plainDescriptor = {
            content_object_id: `assignment/4`,
            projectionDefault: null,
            getDialogTitle: (): string => `Vorstand`
        };
        expect(projection.isEqualToDescriptor(plainDescriptor)).toBe(true);
        // The plain election slide is no candidacy slide
        expect(projection.isEqualToDescriptor(describeCandidacy(erika))).toBe(false);
    });

    it(`keeps the candidacy in the descriptor of an existing projection`, () => {
        const candidacyProjection = createProjection({
            type: ASSIGNMENT_CANDIDATE_PROJECTION_TYPE,
            options: { assignment_candidate_id: 2 }
        });
        expect(candidacyProjection.getProjectionBuildDescriptor().options).toEqual({ assignment_candidate_id: 2 });
        // Other slides keep the upstream behavior and do not compare their options
        const otherProjection = createProjection({ type: `agenda_item_list`, options: { only_main_items: true } });
        expect(otherProjection.getProjectionBuildDescriptor().options).toBeUndefined();
    });

    it(`shows the candidate as projector title`, () => {
        const assignmentWithCandidates = createViewModel(new ViewAssignment(assignmentModel), assignmentModel, {
            getTitle: () => `Vorstand`,
            candidates: [erika, max]
        });
        const projection = new Projection({
            id: 7,
            type: ASSIGNMENT_CANDIDATE_PROJECTION_TYPE,
            options: { assignment_candidate_id: 2 }
        });
        expect(assignmentWithCandidates.getProjectorTitle(projection)).toEqual({
            title: `Max Mustermann`,
            subtitle: `Vorstand`
        });
        expect(assignmentWithCandidates.getProjectorTitle(new Projection({ id: 8 }))).toEqual({ title: `Vorstand` });
    });

    it(`does not use the label for deleted users while the user is not loaded`, () => {
        const assignmentWithCandidates = createViewModel(new ViewAssignment(assignmentModel), assignmentModel, {
            getTitle: () => `Vorstand`,
            candidates: [createCandidate(2, `Unknown participant`, false)]
        });
        const projection = new Projection({
            id: 7,
            type: ASSIGNMENT_CANDIDATE_PROJECTION_TYPE,
            options: { assignment_candidate_id: 2 }
        });
        expect(assignmentWithCandidates.getProjectorTitle(projection)).toEqual({
            title: `Vorstand`,
            subtitle: `Candidate`
        });
    });

    it(`titles a removed candidacy like the election slide it falls back to`, () => {
        const projection = new Projection({
            id: 7,
            type: ASSIGNMENT_CANDIDATE_PROJECTION_TYPE,
            options: { assignment_candidate_id: 2 }
        });
        const withoutMax = createViewModel(new ViewAssignment(assignmentModel), assignmentModel, {
            getTitle: () => `Vorstand`,
            candidates: [erika]
        });
        expect(withoutMax.getProjectorTitle(projection)).toEqual({ title: `Vorstand` });
        expect(assignment.getProjectorTitle(projection)).toEqual({ title: `Vorstand` });
    });

    describe(`projecting`, () => {
        // Only the payload is of interest here, so the repository is created without dependency injection
        function createRepository(): { repo: ProjectorRepositoryService; send: jasmine.Spy } {
            const repo = Object.create(ProjectorRepositoryService.prototype) as ProjectorRepositoryService;
            const send = jasmine.createSpy(`sendActionToBackend`).and.resolveTo(undefined);
            Object.defineProperty(repo, `activeMeetingId`, { get: () => 1 });
            Object.defineProperty(repo, `sendActionToBackend`, { value: send });
            return { repo, send };
        }

        const projector = { id: 2 } as never;

        it(`leaves the other projectors alone when a candidacy is projected`, async () => {
            const { repo, send } = createRepository();
            await repo.project(describeCandidacy(max), [projector], null);
            expect(send).toHaveBeenCalledWith(ProjectorAction.PROJECT, {
                ids: [2],
                content_object_id: `assignment/4`,
                meeting_id: 1,
                options: { assignment_candidate_id: 2 },
                type: ASSIGNMENT_CANDIDATE_PROJECTION_TYPE,
                keep_active_projections: true
            });
        });

        it(`keeps the upstream payload for other slides`, async () => {
            const { repo, send } = createRepository();
            const descriptor = {
                content_object_id: `assignment/4`,
                projectionDefault: null,
                getDialogTitle: (): string => ``
            };
            await repo.project(descriptor, [projector], { single_votes: true });
            expect(send).toHaveBeenCalledWith(ProjectorAction.PROJECT, {
                ids: [2],
                content_object_id: `assignment/4`,
                meeting_id: 1,
                options: { single_votes: true }
            });
        });
    });
});

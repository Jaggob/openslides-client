import { ViewModelRelations } from '@app/site/base/base-view-model';

import { HasProjectorTitle, ProjectorTitle } from '../../../../../../domain/interfaces/has-projector-title';
import { Projection } from '../../../../../../domain/models/projector/projection';
import { ProjectiondefaultValue } from '../../../../../../domain/models/projector/projection-default';
import { BaseProjectableViewModel } from '../../../view-models/base-projectable-model';
import { HasMeeting } from '../../../view-models/has-meeting';
import { ProjectionBuildDescriptor } from '../../../view-models/projection-build-descriptor';
import { ASSIGNMENT_CANDIDATE_PROJECTION_TYPE } from '../../assignments/definitions/assignment-candidate-projection';
import { ViewProjector } from './view-projector';

export class ViewProjection extends BaseProjectableViewModel<Projection> {
    public static COLLECTION = Projection.COLLECTION;
    protected _collection = Projection.COLLECTION;

    public get projection(): Projection {
        return this._model;
    }

    public isEqualToDescriptor(descriptor: ProjectionBuildDescriptor | null): boolean {
        if (!this || !descriptor) {
            return false;
        }
        return (
            this.content_object_id === descriptor.content_object_id &&
            (!!this.stable === !!descriptor.stable || descriptor.stableToggle) &&
            ((!this.type && !descriptor.type) || this.type === descriptor.type) &&
            Object.entries(descriptor.options ?? {}).every(([key, value]) => this.options?.[key] === value)
        );
    }

    public override getProjectorTitle(): ProjectorTitle {
        return this.content_object.getProjectorTitle(this.getModel());
    }

    public override getTitle = (): string => this.getProjectorTitle().title;

    public getSubtitle(): string {
        return this.getProjectorTitle().subtitle || ``;
    }

    public getProjectiondefault(): ProjectiondefaultValue | null {
        if (this.content_object?.getProjectiondefault) {
            return this.content_object?.getProjectiondefault();
        }
        return null;
    }

    public override getProjectionBuildDescriptor(): ProjectionBuildDescriptor {
        return {
            content_object_id: this.content_object_id,
            stable: this.stable,
            type: this.type,
            // Only the options tell the candidacies of an election apart
            options: this.type === ASSIGNMENT_CANDIDATE_PROJECTION_TYPE ? this.options : undefined,
            getDialogTitle: this.getTitle,
            projectionDefault: this.getProjectiondefault()
        };
    }
}
interface IProjectionRelations {
    current_projector?: ViewProjector;
    preview_projector?: ViewProjector;
    history_projector?: ViewProjector;
    content_object: BaseProjectableViewModel & HasProjectorTitle;
}
export interface ViewProjection extends Projection, ViewModelRelations<IProjectionRelations>, HasMeeting {}

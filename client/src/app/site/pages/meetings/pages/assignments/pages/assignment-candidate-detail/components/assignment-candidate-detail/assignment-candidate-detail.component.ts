import { ChangeDetectionStrategy, Component, inject, OnInit, ViewChild } from '@angular/core';
import { FormControl } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Id } from '@app/domain/definitions/key-types';
import { Assignment } from '@app/domain/models/assignments/assignment';
import { ActionService } from '@app/gateways/actions';
import { UserAction } from '@app/gateways/repositories/users/user-action';
import { BaseMeetingComponent } from '@app/site/pages/meetings/base/base-meeting.component';
import { OperatorService } from '@app/site/services/operator.service';
import { ViewPortService } from '@app/site/services/view-port.service';
import { EditorComponent } from '@app/ui/modules/editor/components/editor/editor.component';
import { _ } from '@ngx-translate/core';

import { AssignmentControllerService } from '../../../../services/assignment-controller.service';
import { ViewAssignment } from '../../../../view-models/view-assignment';
import { ViewAssignmentCandidate } from '../../../../view-models/view-assignment-candidate';

/**
 * Shows a single candidacy of an election: the name of the candidate and the meeting specific
 * "about me" text as application text. Allows to step through all candidacies of the election
 * like in the motion view, to project the current one and to edit the own text.
 */
@Component({
    selector: `os-assignment-candidate-detail`,
    templateUrl: `./assignment-candidate-detail.component.html`,
    styleUrls: [`./assignment-candidate-detail.component.scss`],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class AssignmentCandidateDetailComponent extends BaseMeetingComponent implements OnInit {
    public readonly COLLECTION = Assignment.COLLECTION;
    public readonly PREVIOUS = _(`Previous`);
    public readonly NEXT = _(`Next`);

    public assignment: ViewAssignment | null = null;
    public candidate: ViewAssignmentCandidate | null = null;
    public previousCandidate: ViewAssignmentCandidate | null = null;
    public nextCandidate: ViewAssignmentCandidate | null = null;

    /**
     * Candidates can edit their own "about me" text here.
     */
    public isEditingAboutMe = false;
    public readonly aboutMeControl = new FormControl<string>(``);

    /**
     * After a click on the edit button the text can be typed right away.
     */
    @ViewChild(EditorComponent)
    public set aboutMeEditor(editor: EditorComponent | undefined) {
        setTimeout(() => editor?.editor?.commands.focus(`end`));
    }

    public vp = inject(ViewPortService);

    private actions = inject(ActionService);
    private assignmentRepo = inject(AssignmentControllerService);
    private operator = inject(OperatorService);
    private route = inject(ActivatedRoute);

    private _assignmentId: Id | null = null;
    private _candidateId: Id | null = null;

    public get assignmentUrl(): string {
        return `/${this.activeMeetingId}/assignments/${this.assignment?.sequential_number ?? ``}`;
    }

    /**
     * The "about me" text is only readable with user.can_see or for the candidates themselves.
     */
    public get canSeeAboutMe(): boolean {
        return this.operator.hasPerms(this.permission.userCanSee) || this.isOwnCandidacy;
    }

    public get isOwnCandidacy(): boolean {
        return !!this.candidate?.user_id && this.candidate.user_id === this.operator.operatorId;
    }

    public get participantEditUrl(): string {
        return `/${this.activeMeetingId}/participants/${this.candidate?.user_id}/edit`;
    }

    public ngOnInit(): void {
        this.updateSubscription(
            `route`,
            this.route.params.subscribe(params => {
                this._candidateId = +params[`candidateId`] || null;
                this.updateCandidate();
            })
        );
    }

    public onIdFound(id: Id | null): void {
        if (!id || id === this._assignmentId) {
            return;
        }
        this._assignmentId = id;
        this.updateSubscription(
            `assignment`,
            this.assignmentRepo.getViewModelObservable(id).subscribe(assignment => {
                this.assignment = assignment ?? null;
                this.updateCandidate();
            })
        );
    }

    /**
     * The buttons only show arrows on small screens, so the label names the direction and the candidate.
     */
    public getNavLabel(direction: string, candidate: ViewAssignmentCandidate | null): string {
        const label = this.translate.instant(direction);
        return candidate ? `${label}: ${candidate.getTitle()}` : label;
    }

    public navigateToCandidate(candidate: ViewAssignmentCandidate | null): void {
        if (candidate) {
            this.router.navigateByUrl(`${this.assignmentUrl}/candidates/${candidate.id}`);
        }
    }

    public editAboutMe(): void {
        this.aboutMeControl.setValue(this.candidate?.meeting_user?.about_me ?? ``);
        this.isEditingAboutMe = true;
    }

    /**
     * Save action of the head bar, which shows a spinner while it runs.
     */
    public saveAboutMe = async (): Promise<void> => {
        const payload = { about_me: this.aboutMeControl.value ?? ``, meeting_id: this.activeMeetingId };
        try {
            await this.actions.createFromArray([{ action: UserAction.UPDATE_SELF, data: [payload] }]).resolve();
            this.isEditingAboutMe = false;
        } catch (e) {
            this.raiseError(e);
        }
    };

    private updateCandidate(): void {
        const candidates = [...(this.assignment?.candidates ?? [])].sort((a, b) => a.weight - b.weight);
        const index = candidates.findIndex(candidate => candidate.id === this._candidateId);
        const candidate = index >= 0 ? candidates[index] : null;

        if (candidate?.id !== this.candidate?.id) {
            this.isEditingAboutMe = false;
        }
        this.candidate = candidate;
        this.previousCandidate = index > 0 ? candidates[index - 1] : null;
        this.nextCandidate = index >= 0 && index < candidates.length - 1 ? candidates[index + 1] : null;

        if (candidate) {
            super.setTitle(candidate.getTitle(), true);
        }
    }
}

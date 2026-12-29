import { inject, Service } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Permission } from '@app/domain/definitions/permission';
import { Presenter } from '@app/gateways/presenter/presenter';
import { PresenterService } from '@app/gateways/presenter/presenter.service';
import { largeDialogSettings } from '@app/infrastructure/utils/dialog-settings';
import { OperatorService } from '@app/site/services/operator.service';
import { _ } from '@ngx-translate/core';

import { ActiveMeetingIdService } from '../../../../services/active-meeting-id.service';
import { TagControllerService } from '../../../motions/modules/tags/services/tag-controller.service/tag-controller.service';
import { ViewTag } from '../../../motions/modules/tags/view-models/view-tag';
import { AgendaItemControllerService } from '../../services/agenda-item-controller.service/agenda-item-controller.service';
import { ViewAgendaItem } from '../../view-models/view-agenda-item';
import { TopicPlaceholder, TopicSubmitDialogComponent, TopicSubmitDialogData } from './topic-submit-dialog.component';

/**
 * New topics may be added below agenda items carrying a tag with the first name. Empty topics carrying a tag
 * with the second name may be filled in. The backend uses the same names.
 */
const SUBMISSION_TAG_NAME = `Berichte können eingereicht werden`;
const PLACEHOLDER_TAG_NAME = `Kann von Teilnehmenden ausgefüllt werden`;

function isOpenForSubmission(item: ViewAgendaItem): boolean {
    return !item.is_internal && !item.is_hidden && !!item.tags?.some(tag => tag.name === SUBMISSION_TAG_NAME);
}

/**
 * Lets participants without agenda permissions submit topics.
 */
@Service()
export class TopicSubmitDialogService {
    private dialog = inject(MatDialog);
    private operator = inject(OperatorService);
    private itemRepo = inject(AgendaItemControllerService);
    private tagRepo = inject(TagControllerService);
    private presenter = inject(PresenterService);
    private activeMeetingId = inject(ActiveMeetingIdService);

    /**
     * Placeholders that are not public are unknown here, so their tag has to be enough.
     */
    public get canSubmit(): boolean {
        return (
            this.operator.hasPerms(Permission.motionCanCreate) &&
            (this.itemRepo.getSortedViewModelList().some(isOpenForSubmission) ||
                this.tagRepo.getViewModelList().some(tag => tag.name === PLACEHOLDER_TAG_NAME))
        );
    }

    /**
     * The tags for submissions are only switches and would needlessly fill the list.
     */
    public getVisibleTags(item: ViewAgendaItem): ViewTag[] {
        return item.tags?.filter(tag => ![SUBMISSION_TAG_NAME, PLACEHOLDER_TAG_NAME].includes(tag.name)) ?? [];
    }

    public async open(): Promise<void> {
        const placeholders = await this.presenter.call<TopicPlaceholder[]>(Presenter.GET_TOPIC_PLACEHOLDERS, {
            meeting_id: this.activeMeetingId.meetingId
        });
        const data: TopicSubmitDialogData = {
            placeholders,
            // The agenda list reorders the shared list, so restore the order of the agenda.
            parents: this.itemRepo
                .getSortedViewModelList()
                .filter(isOpenForSubmission)
                .sort((a, b) => a.tree_weight - b.tree_weight)
        };
        if (!data.parents.length && !placeholders.length) {
            throw new Error(_(`There is nothing to submit at the moment.`));
        }
        // The button may have been clicked again while waiting.
        if (!this.dialog.openDialogs.length) {
            this.dialog.open(TopicSubmitDialogComponent, { ...largeDialogSettings, disableClose: true, data });
        }
    }
}

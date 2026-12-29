import { inject, Service } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Permission } from '@app/domain/definitions/permission';
import { largeDialogSettings } from '@app/infrastructure/utils/dialog-settings';
import { OperatorService } from '@app/site/services/operator.service';

import { ViewTag } from '../../../motions/modules/tags/view-models/view-tag';
import { AgendaItemControllerService } from '../../services/agenda-item-controller.service/agenda-item-controller.service';
import { ViewAgendaItem } from '../../view-models/view-agenda-item';
import { TopicSubmitDialogComponent } from './topic-submit-dialog.component';

/**
 * Agenda items carrying a tag with this name accept submissions. The backend uses the same name.
 */
const SUBMISSION_TAG_NAME = `Berichte können eingereicht werden`;

function isOpenForSubmission(item: ViewAgendaItem): boolean {
    return !item.is_internal && !item.is_hidden && !!item.tags?.some(tag => tag.name === SUBMISSION_TAG_NAME);
}

/**
 * Lets participants without agenda permissions submit new topics below open agenda items.
 */
@Service()
export class TopicSubmitDialogService {
    private dialog = inject(MatDialog);
    private operator = inject(OperatorService);
    private itemRepo = inject(AgendaItemControllerService);

    public get canSubmit(): boolean {
        return (
            this.operator.hasPerms(Permission.motionCanCreate) &&
            this.itemRepo.getSortedViewModelList().some(isOpenForSubmission)
        );
    }

    /**
     * The submission tag is only a switch and would needlessly fill the list.
     */
    public getVisibleTags(item: ViewAgendaItem): ViewTag[] {
        return item.tags?.filter(tag => tag.name !== SUBMISSION_TAG_NAME) ?? [];
    }

    public open(): void {
        this.dialog.open(TopicSubmitDialogComponent, {
            ...largeDialogSettings,
            disableClose: true,
            // The agenda list reorders the shared list, so restore the order of the agenda.
            data: this.itemRepo
                .getSortedViewModelList()
                .filter(isOpenForSubmission)
                .sort((a, b) => a.tree_weight - b.tree_weight)
        });
    }
}

import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { BaseComponent } from '@app/site/base/base.component';
import { EditorModule } from '@app/ui/modules/editor';
import { TranslatePipe } from '@ngx-translate/core';

import { ViewTag } from '../../../motions/modules/tags/view-models/view-tag';
import { TopicControllerService } from '../../modules/topics/services/topic-controller.service/topic-controller.service';
import { ViewAgendaItem } from '../../view-models/view-agenda-item';

/**
 * Agenda items carrying a tag with this name accept submissions. The backend uses the same name.
 */
export const SUBMISSION_TAG_NAME = `Berichte können eingereicht werden`;

/**
 * Returns the agenda items below which participants may submit new topics.
 */
export function getSubmissionParents(items: ViewAgendaItem[], tags: ViewTag[]): ViewAgendaItem[] {
    const openTagIds = tags.filter(tag => tag.name === SUBMISSION_TAG_NAME).map(tag => tag.id);
    return items.filter(
        item => !item.is_internal && !item.is_hidden && item.tag_ids?.some(id => openTagIds.includes(id))
    );
}

/**
 * Lets participants without agenda permissions add a new topic below one of the given agenda items.
 */
@Component({
    selector: `os-topic-submit-dialog`,
    templateUrl: `./topic-submit-dialog.component.html`,
    styleUrls: [`./topic-submit-dialog.component.scss`],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [
        ReactiveFormsModule,
        MatButtonModule,
        MatDialogModule,
        MatFormFieldModule,
        MatInputModule,
        MatSelectModule,
        EditorModule,
        TranslatePipe
    ]
})
export class TopicSubmitDialogComponent extends BaseComponent {
    public readonly parents: ViewAgendaItem[] = inject(MAT_DIALOG_DATA);

    public form: UntypedFormGroup = inject(UntypedFormBuilder).group({
        agenda_parent_id: [this.parents.length === 1 ? this.parents[0].id : null, Validators.required],
        title: [``, [Validators.required, Validators.pattern(/\S/), Validators.maxLength(256)]],
        text: [``]
    });

    public isSending = false;

    private dialogRef = inject(MatDialogRef<TopicSubmitDialogComponent>);
    private topicRepo = inject(TopicControllerService);

    public async submit(): Promise<void> {
        if (this.form.invalid || this.isSending) {
            return;
        }
        this.isSending = true;
        try {
            const { agenda_parent_id, title, text } = this.form.value;
            await this.topicRepo.submit({ agenda_parent_id, title: title.trim(), text: text || undefined });
            this.dialogRef.close(true);
            this.matSnackBar.open(
                this.translate.instant(`The report has been submitted.`),
                this.translate.instant(`Ok`),
                { duration: 5000 }
            );
        } catch (e) {
            this.raiseError(e);
        } finally {
            this.isSending = false;
        }
    }
}

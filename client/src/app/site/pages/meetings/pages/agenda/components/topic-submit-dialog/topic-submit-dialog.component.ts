import { ChangeDetectionStrategy, Component, HostListener, inject } from '@angular/core';
import {
    AbstractControl,
    ReactiveFormsModule,
    UntypedFormBuilder,
    UntypedFormGroup,
    ValidationErrors,
    Validators
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Id } from '@app/domain/definitions/key-types';
import { ActionService } from '@app/gateways/actions';
import { isEmptyHtml } from '@app/infrastructure/utils/functions';
import { BaseComponent } from '@app/site/base/base.component';
import { EditorModule } from '@app/ui/modules/editor';
import { TranslatePipe } from '@ngx-translate/core';

import { ViewAgendaItem } from '../../view-models/view-agenda-item';

export interface TopicPlaceholder {
    id: Id;
    title: string;
}

export interface TopicSubmitDialogData {
    /** Agenda items below which new topics may be added */
    parents: ViewAgendaItem[];
    /** Empty topics that may be filled in */
    placeholders: TopicPlaceholder[];
}

const NEW_TOPIC = 0;

function requiredHtml(control: AbstractControl): ValidationErrors | null {
    return isEmptyHtml(control.value) ? { required: true } : null;
}

/**
 * Lets participants without agenda permissions fill in a placeholder or add a new topic.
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
    public readonly NEW_TOPIC = NEW_TOPIC;

    public readonly data = inject<TopicSubmitDialogData>(MAT_DIALOG_DATA);

    public form: UntypedFormGroup = inject(UntypedFormBuilder).group({
        topic_id: [null, Validators.required],
        agenda_parent_id: [this.data.parents.length === 1 ? this.data.parents[0].id : null, Validators.required],
        title: [``, [Validators.required, Validators.pattern(/\S/)]],
        text: [``]
    });

    public isSending = false;

    private dialogRef = inject(MatDialogRef<TopicSubmitDialogComponent>);
    private actions = inject(ActionService);

    public constructor() {
        super();
        const { topic_id, agenda_parent_id, title, text } = this.form.controls;
        topic_id.valueChanges.subscribe(id => {
            // Place and title of a placeholder are fixed, but it needs a text.
            for (const control of [agenda_parent_id, title]) {
                if (id === NEW_TOPIC) {
                    control.enable();
                } else {
                    control.disable();
                }
            }
            text.setValidators(id === NEW_TOPIC ? null : requiredHtml);
            text.updateValueAndValidity();
        });
        topic_id.setValue(this.data.placeholders.length ? null : NEW_TOPIC);
    }

    /**
     * The agenda list behind the dialog would move the cursor into its search field.
     */
    @HostListener(`body:keydown.control.f`, [`$event`])
    @HostListener(`body:keydown.meta.f`, [`$event`])
    public onSearchShortcut(event: Event): void {
        event.stopPropagation();
    }

    public async submit(): Promise<void> {
        if (this.form.invalid || this.isSending) {
            return;
        }
        this.isSending = true;
        try {
            const { topic_id, agenda_parent_id, title, text } = this.form.value;
            const action =
                topic_id === NEW_TOPIC
                    ? {
                          action: `topic.submit`,
                          data: [{ agenda_parent_id, title: title.trim(), text: text || undefined }]
                      }
                    : { action: `topic.submit_text`, data: [{ id: topic_id, text }] };
            await this.actions.createFromArray([action]).resolve();
            this.dialogRef.close();
            this.matSnackBar.open(
                this.translate.instant(
                    `The report has been submitted. It becomes visible once the agenda managers have released it.`
                ),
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

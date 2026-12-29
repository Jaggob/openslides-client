import { ChangeDetectionStrategy, Component, HostListener, inject } from '@angular/core';
import { ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ActionService } from '@app/gateways/actions';
import { BaseComponent } from '@app/site/base/base.component';
import { EditorModule } from '@app/ui/modules/editor';
import { TranslatePipe } from '@ngx-translate/core';

import { ViewAgendaItem } from '../../view-models/view-agenda-item';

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
        title: [``, [Validators.required, Validators.pattern(/\S/)]],
        text: [``]
    });

    public isSending = false;

    private dialogRef = inject(MatDialogRef<TopicSubmitDialogComponent>);
    private actions = inject(ActionService);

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
            const { agenda_parent_id, title, text } = this.form.value;
            const payload = { agenda_parent_id, title: title.trim(), text: text || undefined };
            await this.actions.createFromArray([{ action: `topic.submit`, data: [payload] }]).resolve();
            this.dialogRef.close();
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

// Loaded first because of circular imports between the repositories and the operator service.
import '@app/gateways/repositories/meeting_user';

import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Action, ActionService } from '@app/gateways/actions';
import { ViewAgendaItem } from '@app/site/pages/meetings/pages/agenda';
import { ComponentServiceCollectorService } from '@app/site/services/component-service-collector.service';
import { TranslateService } from '@ngx-translate/core';

import { TopicPlaceholder, TopicSubmitDialogComponent } from './topic-submit-dialog.component';

describe(`TopicSubmitDialogComponent`, () => {
    let actions: jasmine.SpyObj<ActionService>;
    let resolve: jasmine.Spy;
    let snackBar: jasmine.SpyObj<MatSnackBar>;
    let dialogRef: jasmine.SpyObj<MatDialogRef<TopicSubmitDialogComponent>>;

    const create = (...parentIds: number[]): TopicSubmitDialogComponent => createWithPlaceholders([], parentIds);

    const createWithPlaceholders = (
        placeholders: TopicPlaceholder[],
        parentIds: number[]
    ): TopicSubmitDialogComponent => {
        TestBed.configureTestingModule({
            imports: [TopicSubmitDialogComponent],
            providers: [
                {
                    provide: MAT_DIALOG_DATA,
                    useValue: { placeholders, parents: parentIds.map(id => ({ id }) as ViewAgendaItem) }
                },
                { provide: MatDialogRef, useValue: dialogRef },
                { provide: ActionService, useValue: actions },
                { provide: ComponentServiceCollectorService, useValue: { matSnackBar: snackBar } },
                { provide: TranslateService, useValue: { instant: (text: string): string => text } }
            ]
        }).overrideComponent(TopicSubmitDialogComponent, { set: { template: ``, imports: [], styleUrls: [] } });
        const component = TestBed.createComponent(TopicSubmitDialogComponent).componentInstance;
        spyOn(component, `raiseError`);
        return component;
    };

    beforeEach(() => {
        resolve = jasmine.createSpy(`resolve`).and.resolveTo([{ id: 1 }]);
        actions = jasmine.createSpyObj<ActionService>(`ActionService`, [`createFromArray`]);
        actions.createFromArray.and.returnValue({ resolve } as unknown as Action<any>);
        snackBar = jasmine.createSpyObj<MatSnackBar>(`MatSnackBar`, [`open`, `dismiss`]);
        dialogRef = jasmine.createSpyObj<MatDialogRef<TopicSubmitDialogComponent>>(`MatDialogRef`, [`close`]);
    });

    it(`preselects the parent only if there is a single one`, () => {
        expect(create(7).form.value.agenda_parent_id).toBe(7);
        TestBed.resetTestingModule();
        expect(create(7, 8).form.value.agenda_parent_id).toBeNull();
    });

    it(`sends the report, closes and confirms it`, async () => {
        const component = create(7);
        component.form.patchValue({ title: ` Report `, text: `<p>Text</p>` });
        await component.submit();
        expect(actions.createFromArray).toHaveBeenCalledOnceWith([
            { action: `topic.submit`, data: [{ agenda_parent_id: 7, title: `Report`, text: `<p>Text</p>` }] }
        ]);
        expect(dialogRef.close).toHaveBeenCalledTimes(1);
        expect(snackBar.open).toHaveBeenCalledTimes(1);
    });

    it(`does not send without a title`, async () => {
        const component = create(7);
        component.form.patchValue({ title: `  ` });
        await component.submit();
        expect(actions.createFromArray).not.toHaveBeenCalled();
    });

    it(`fills in a placeholder with nothing but a text`, async () => {
        const component = createWithPlaceholders([{ id: 20, title: `Finances` }], [7]);
        expect(component.form.value.topic_id).toBeNull();
        component.form.patchValue({ text: `<p>Text</p>` });
        await component.submit();
        component.form.patchValue({ topic_id: 20, text: `<p></p>` });
        await component.submit();
        expect(actions.createFromArray).not.toHaveBeenCalled();
        component.form.patchValue({ text: `<p>Text</p>` });
        await component.submit();
        expect(actions.createFromArray).toHaveBeenCalledOnceWith([
            { action: `topic.submit_text`, data: [{ id: 20, text: `<p>Text</p>` }] }
        ]);
        expect(dialogRef.close).toHaveBeenCalledTimes(1);
    });

    it(`allows a new topic next to placeholders`, async () => {
        const component = createWithPlaceholders([{ id: 20, title: `Finances` }], [7]);
        component.form.patchValue({ topic_id: 20 });
        component.form.patchValue({ topic_id: component.NEW_TOPIC });
        await component.submit();
        expect(actions.createFromArray).not.toHaveBeenCalled();
        component.form.patchValue({ title: `Report` });
        await component.submit();
        expect(actions.createFromArray).toHaveBeenCalledOnceWith([
            { action: `topic.submit`, data: [{ agenda_parent_id: 7, title: `Report`, text: undefined }] }
        ]);
    });

    it(`stays open if sending fails`, async () => {
        resolve.and.rejectWith(new Error(`failed`));
        const component = create(7);
        component.form.patchValue({ title: `Report` });
        await component.submit();
        expect(component.raiseError).toHaveBeenCalled();
        expect(dialogRef.close).not.toHaveBeenCalled();
        expect(snackBar.open).not.toHaveBeenCalled();
        expect(component.isSending).toBeFalse();
    });

    it(`does not send without a parent`, async () => {
        const component = create(7, 8);
        component.form.patchValue({ title: `Report` });
        await component.submit();
        expect(actions.createFromArray).not.toHaveBeenCalled();
    });

    it(`sends only once if submitted twice`, async () => {
        const component = create(7);
        component.form.patchValue({ title: `Report` });
        await Promise.all([component.submit(), component.submit()]);
        expect(actions.createFromArray).toHaveBeenCalledTimes(1);
    });

    it(`keeps the search shortcut away from the list behind the dialog`, () => {
        create(7);
        const onDocument = jasmine.createSpy(`onDocument`);
        // The focus may also be outside of the component, e.g. on the frame of the dialog.
        const press = (modifiers: KeyboardEventInit): void => {
            document.body.dispatchEvent(new KeyboardEvent(`keydown`, { key: `f`, bubbles: true, ...modifiers }));
        };
        document.addEventListener(`keydown`, onDocument);
        press({ ctrlKey: true });
        press({ metaKey: true });
        expect(onDocument).not.toHaveBeenCalled();
        press({});
        expect(onDocument).toHaveBeenCalledTimes(1);
        document.removeEventListener(`keydown`, onDocument);
    });
});

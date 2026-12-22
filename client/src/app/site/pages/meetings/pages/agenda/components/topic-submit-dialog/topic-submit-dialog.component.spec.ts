// Loaded first because of circular imports between the repositories and the operator service.
import '@app/gateways/repositories/meeting_user';

import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ViewAgendaItem } from '@app/site/pages/meetings/pages/agenda';
import { TopicControllerService } from '@app/site/pages/meetings/pages/agenda/modules/topics/services/topic-controller.service/topic-controller.service';
import { ViewTag } from '@app/site/pages/meetings/pages/motions/modules/tags/view-models/view-tag';
import { ComponentServiceCollectorService } from '@app/site/services/component-service-collector.service';
import { TranslateService } from '@ngx-translate/core';

import { getSubmissionParents, TopicSubmitDialogComponent } from './topic-submit-dialog.component';

describe(`TopicSubmitDialogComponent`, () => {
    let topicRepo: jasmine.SpyObj<TopicControllerService>;
    let snackBar: jasmine.SpyObj<MatSnackBar>;
    let dialogRef: jasmine.SpyObj<MatDialogRef<TopicSubmitDialogComponent>>;

    const create = (...parentIds: number[]): TopicSubmitDialogComponent => {
        TestBed.configureTestingModule({
            imports: [TopicSubmitDialogComponent],
            providers: [
                { provide: MAT_DIALOG_DATA, useValue: parentIds.map(id => ({ id }) as ViewAgendaItem) },
                { provide: MatDialogRef, useValue: dialogRef },
                { provide: TopicControllerService, useValue: topicRepo },
                { provide: ComponentServiceCollectorService, useValue: { matSnackBar: snackBar } },
                { provide: TranslateService, useValue: { instant: (text: string): string => text } }
            ]
        }).overrideComponent(TopicSubmitDialogComponent, { set: { template: ``, imports: [], styleUrls: [] } });
        const component = TestBed.createComponent(TopicSubmitDialogComponent).componentInstance;
        spyOn(component, `raiseError`);
        return component;
    };

    beforeEach(() => {
        topicRepo = jasmine.createSpyObj<TopicControllerService>(`TopicControllerService`, [`submit`]);
        topicRepo.submit.and.resolveTo({ id: 1 });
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
        expect(topicRepo.submit).toHaveBeenCalledOnceWith({
            agenda_parent_id: 7,
            title: `Report`,
            text: `<p>Text</p>`
        });
        expect(dialogRef.close).toHaveBeenCalledOnceWith(true);
        expect(snackBar.open).toHaveBeenCalledTimes(1);
    });

    it(`does not send without a title`, async () => {
        const component = create(7);
        component.form.patchValue({ title: `  ` });
        await component.submit();
        expect(topicRepo.submit).not.toHaveBeenCalled();
    });

    it(`stays open if sending fails`, async () => {
        topicRepo.submit.and.rejectWith(new Error(`failed`));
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
        expect(topicRepo.submit).not.toHaveBeenCalled();
    });

    it(`sends only once if submitted twice`, async () => {
        const component = create(7);
        component.form.patchValue({ title: `Report` });
        await Promise.all([component.submit(), component.submit()]);
        expect(topicRepo.submit).toHaveBeenCalledTimes(1);
    });
});

describe(`getSubmissionParents`, () => {
    // Written out on purpose: the backend looks for exactly the same name.
    const tags = [
        { id: 1, name: `Berichte können eingereicht werden` },
        { id: 2, name: `Berichte` }
    ] as ViewTag[];
    const item = (id: number, data: Partial<ViewAgendaItem>): ViewAgendaItem => ({ id, ...data }) as ViewAgendaItem;

    it(`returns only public agenda items with the submission tag`, () => {
        const items = [
            item(1, { tag_ids: [1] }),
            item(2, { tag_ids: [2, 1] }),
            item(3, { tag_ids: [2] }),
            item(4, {}),
            item(5, { tag_ids: [1], is_internal: true }),
            item(6, { tag_ids: [1], is_hidden: true })
        ];
        expect(getSubmissionParents(items, tags).map(parent => parent.id)).toEqual([1, 2]);
        expect(getSubmissionParents(items, [])).toEqual([]);
    });
});

// Loaded first because of circular imports between the repositories and the operator service.
import '@app/gateways/repositories/meeting_user';

import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Permission } from '@app/domain/definitions/permission';
import { ViewAgendaItem } from '@app/site/pages/meetings/pages/agenda';
import { ViewTag } from '@app/site/pages/meetings/pages/motions/modules/tags/view-models/view-tag';
import { OperatorService } from '@app/site/services/operator.service';

import { AgendaItemControllerService } from '../../services/agenda-item-controller.service/agenda-item-controller.service';
import { TopicSubmitDialogService } from './topic-submit-dialog.service';

describe(`TopicSubmitDialogService`, () => {
    // Written out on purpose: the backend looks for exactly the same name.
    const open = { name: `Berichte können eingereicht werden` } as ViewTag;
    const other = { name: `Berichte` } as ViewTag;
    const item = (data: Partial<ViewAgendaItem>): ViewAgendaItem => data as ViewAgendaItem;

    let service: TopicSubmitDialogService;
    let dialog: jasmine.SpyObj<MatDialog>;
    let operator: jasmine.SpyObj<OperatorService>;
    let itemRepo: jasmine.SpyObj<AgendaItemControllerService>;

    beforeEach(() => {
        dialog = jasmine.createSpyObj<MatDialog>(`MatDialog`, [`open`]);
        operator = jasmine.createSpyObj<OperatorService>(`OperatorService`, [`hasPerms`]);
        itemRepo = jasmine.createSpyObj<AgendaItemControllerService>(`AgendaItemControllerService`, [
            `getSortedViewModelList`
        ]);
        TestBed.configureTestingModule({
            providers: [
                { provide: MatDialog, useValue: dialog },
                { provide: OperatorService, useValue: operator },
                { provide: AgendaItemControllerService, useValue: itemRepo }
            ]
        });
        service = TestBed.inject(TopicSubmitDialogService);
    });

    it(`allows submitting only with the permission and an open agenda item`, () => {
        itemRepo.getSortedViewModelList.and.returnValue([item({ tags: [open] })]);
        operator.hasPerms.and.returnValue(false);
        expect(service.canSubmit).toBeFalse();
        operator.hasPerms.withArgs(Permission.motionCanCreate).and.returnValue(true);
        expect(service.canSubmit).toBeTrue();
        itemRepo.getSortedViewModelList.and.returnValue([item({ tags: [other] })]);
        expect(service.canSubmit).toBeFalse();
    });

    it(`hides only the submission tag`, () => {
        expect(service.getVisibleTags(item({ tags: [open, other] }))).toEqual([other]);
        expect(service.getVisibleTags(item({}))).toEqual([]);
    });

    it(`offers only open and public agenda items in the order of the agenda`, () => {
        // The agenda list sorts the shared list by the weight below the respective parent.
        itemRepo.getSortedViewModelList.and.returnValue([
            item({ id: 31, tree_weight: 4, tags: [open] }),
            item({ id: 51, tree_weight: 8, tags: [open] }),
            item({ id: 32, tree_weight: 5, tags: [other, open] }),
            item({ id: 52, tree_weight: 9, tags: [other] }),
            item({ id: 33, tree_weight: 6 }),
            item({ id: 53, tree_weight: 10, tags: [open], is_internal: true }),
            item({ id: 54, tree_weight: 11, tags: [open], is_hidden: true })
        ]);
        service.open();
        const parents = dialog.open.calls.mostRecent().args[1]!.data as ViewAgendaItem[];
        expect(parents.map(parent => parent.id)).toEqual([31, 32, 51]);
    });
});

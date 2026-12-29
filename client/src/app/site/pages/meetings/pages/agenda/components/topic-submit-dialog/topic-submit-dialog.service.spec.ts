// Loaded first because of circular imports between the repositories and the operator service.
import '@app/gateways/repositories/meeting_user';

import { TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { Permission } from '@app/domain/definitions/permission';
import { Presenter } from '@app/gateways/presenter/presenter';
import { PresenterService } from '@app/gateways/presenter/presenter.service';
import { ViewAgendaItem } from '@app/site/pages/meetings/pages/agenda';
import { TagControllerService } from '@app/site/pages/meetings/pages/motions/modules/tags/services/tag-controller.service/tag-controller.service';
import { ViewTag } from '@app/site/pages/meetings/pages/motions/modules/tags/view-models/view-tag';
import { ActiveMeetingIdService } from '@app/site/pages/meetings/services/active-meeting-id.service';
import { OperatorService } from '@app/site/services/operator.service';

import { AgendaItemControllerService } from '../../services/agenda-item-controller.service/agenda-item-controller.service';
import { TopicSubmitDialogData } from './topic-submit-dialog.component';
import { TopicSubmitDialogService } from './topic-submit-dialog.service';

describe(`TopicSubmitDialogService`, () => {
    // Written out on purpose: the backend looks for exactly the same names.
    const open = { name: `Berichte können eingereicht werden` } as ViewTag;
    const fillable = { name: `Kann von Teilnehmenden ausgefüllt werden` } as ViewTag;
    const other = { name: `Berichte` } as ViewTag;
    const item = (data: Partial<ViewAgendaItem>): ViewAgendaItem => data as ViewAgendaItem;

    let service: TopicSubmitDialogService;
    let dialog: jasmine.SpyObj<MatDialog>;
    let openDialogs: MatDialogRef<unknown>[];
    let operator: jasmine.SpyObj<OperatorService>;
    let itemRepo: jasmine.SpyObj<AgendaItemControllerService>;
    let tagRepo: jasmine.SpyObj<TagControllerService>;
    let presenter: jasmine.SpyObj<PresenterService>;

    beforeEach(() => {
        openDialogs = [];
        dialog = jasmine.createSpyObj<MatDialog>(`MatDialog`, [`open`], { openDialogs });
        operator = jasmine.createSpyObj<OperatorService>(`OperatorService`, [`hasPerms`]);
        itemRepo = jasmine.createSpyObj<AgendaItemControllerService>(`AgendaItemControllerService`, [
            `getSortedViewModelList`
        ]);
        itemRepo.getSortedViewModelList.and.returnValue([]);
        tagRepo = jasmine.createSpyObj<TagControllerService>(`TagControllerService`, [`getViewModelList`]);
        tagRepo.getViewModelList.and.returnValue([other]);
        presenter = jasmine.createSpyObj<PresenterService>(`PresenterService`, [`call`]);
        presenter.call.and.resolveTo([]);
        TestBed.configureTestingModule({
            providers: [
                { provide: MatDialog, useValue: dialog },
                { provide: OperatorService, useValue: operator },
                { provide: AgendaItemControllerService, useValue: itemRepo },
                { provide: TagControllerService, useValue: tagRepo },
                { provide: PresenterService, useValue: presenter },
                { provide: ActiveMeetingIdService, useValue: { meetingId: 5 } }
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
        // The placeholders themselves may not be public.
        tagRepo.getViewModelList.and.returnValue([other, fillable]);
        expect(service.canSubmit).toBeTrue();
        operator.hasPerms.withArgs(Permission.motionCanCreate).and.returnValue(false);
        expect(service.canSubmit).toBeFalse();
    });

    it(`hides only the tags for submissions`, () => {
        expect(service.getVisibleTags(item({ tags: [open, other, fillable] }))).toEqual([other]);
        expect(service.getVisibleTags(item({}))).toEqual([]);
    });

    it(`offers only open and public agenda items in the order of the agenda`, async () => {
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
        await service.open();
        const data = dialog.open.calls.mostRecent().args[1]!.data as TopicSubmitDialogData;
        expect(data.parents.map(parent => parent.id)).toEqual([31, 32, 51]);
    });

    it(`offers the placeholders of the meeting`, async () => {
        const placeholders = [{ id: 20, title: `Finances` }];
        presenter.call.withArgs(Presenter.GET_TOPIC_PLACEHOLDERS, { meeting_id: 5 }).and.resolveTo(placeholders);
        await service.open();
        expect(dialog.open.calls.mostRecent().args[1]!.data).toEqual({ placeholders, parents: [] });
    });

    it(`opens only once if the button is clicked twice`, async () => {
        itemRepo.getSortedViewModelList.and.returnValue([item({ tags: [open] })]);
        dialog.open.and.callFake((): any => openDialogs.push({} as MatDialogRef<unknown>));
        await Promise.all([service.open(), service.open()]);
        expect(dialog.open).toHaveBeenCalledTimes(1);
    });

    it(`does not open without anything to submit`, async () => {
        await expectAsync(service.open()).toBeRejectedWithError(/nothing to submit/);
        expect(dialog.open).not.toHaveBeenCalled();
    });
});

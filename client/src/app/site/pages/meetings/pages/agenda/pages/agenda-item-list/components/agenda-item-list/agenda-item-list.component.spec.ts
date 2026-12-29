// Loaded first because of circular imports between the repositories and the operator service.
import '@app/gateways/repositories/meeting_user';

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { AgendaItemListComponent } from './agenda-item-list.component';

xdescribe(`AgendaItemListComponent`, () => {
    let component: AgendaItemListComponent;
    let fixture: ComponentFixture<AgendaItemListComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            declarations: [AgendaItemListComponent]
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(AgendaItemListComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it(`should create`, () => {
        expect(component).toBeTruthy();
    });
});

describe(`AgendaItemListComponent details dialog`, () => {
    const before = { type: `common`, comment: `Note`, item_number: `1` };

    /**
     * @returns what is sent if the dialog is saved with the given values
     */
    const save = (changes: Partial<typeof before>): Record<string, unknown> => {
        const item: any = { ...before };
        const repo = jasmine.createSpyObj(`AgendaItemControllerService`, [`update`]);
        const dialog = {
            open: (): unknown => {
                // A report is submitted while the dialog is open.
                Object.assign(item, { type: `hidden`, comment: `Eingereicht von Erika. Note` });
                return { afterClosed: () => of({ ...before, ...changes }) };
            }
        };
        // Only the dialog and the repository matter here, so the constructor with its many services is skipped.
        const component = Object.create(AgendaItemListComponent.prototype, { canManage: { value: true } });
        Object.assign(component, { dialog, repo }).openEditInfo(item);
        return repo.update.calls.mostRecent().args[0];
    };

    it(`does not send an unchanged visibility or comment`, () => {
        expect(save({ item_number: `2` })).toEqual({ item_number: `2`, duration: 0 });
    });

    it(`sends a changed visibility and comment`, () => {
        expect(save({ type: `internal`, comment: `` })).toEqual({
            type: `internal`,
            comment: ``,
            item_number: `1`,
            duration: 0
        });
    });
});

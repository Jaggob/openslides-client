// Loaded first because of circular imports between the repositories and the operator service.
import '@app/gateways/repositories/meeting_user';

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormBuilder } from '@angular/forms';
import { BaseMeetingComponent } from '@app/site/pages/meetings/base/base-meeting.component';
import { ViewTopic } from '@app/site/pages/meetings/pages/agenda';
import { Subject } from 'rxjs';

import { TopicControllerService } from '../../../../services/topic-controller.service/topic-controller.service';
import { TopicDetailComponent } from './topic-detail.component';

xdescribe(`TopicDetailComponent`, () => {
    let component: TopicDetailComponent;
    let fixture: ComponentFixture<TopicDetailComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            declarations: [TopicDetailComponent]
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(TopicDetailComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it(`should create`, () => {
        expect(component).toBeTruthy();
    });
});

describe(`TopicDetailComponent form`, () => {
    let component: TopicDetailComponent;
    let repo: jasmine.SpyObj<TopicControllerService>;

    const open = (text?: string): void => {
        component.topic = { topic: { title: `Finances`, text } } as any;
        component.setEditMode(true);
    };
    const sentTexts = (): unknown[] => repo.update.calls.allArgs().map(([update]) => update.text);

    beforeEach(() => {
        repo = jasmine.createSpyObj<TopicControllerService>(`TopicControllerService`, [
            `update`,
            `getViewModelObservable`
        ]);
        repo.update.and.resolveTo();
        // Only the form and the repository matter here, so the constructor with its many services is skipped.
        component = Object.assign(Object.create(TopicDetailComponent.prototype), {
            formBuilder: new UntypedFormBuilder(),
            repo
        });
    });

    it(`shows an empty text after another text`, () => {
        open(`<p>Text</p>`);
        component.setEditMode(false);
        open();
        expect(component.topicForm!.value.text).toBe(``);
    });

    it(`ignores changes of a topic that was shown before`, () => {
        spyOn(BaseMeetingComponent.prototype, `setTitle`);
        const topics = new Map([1, 2].map(id => [id, new Subject<ViewTopic>()]));
        const change = (id: number): void =>
            topics.get(id)!.next({ id, topic: { title: `${id}` }, getListTitle: () => `${id}` } as any);
        repo.getViewModelObservable.and.callFake(id => topics.get(id)!);
        Object.assign(component, { hasLoaded: { resolve: () => {} } });

        component.onIdFound(1);
        change(1);
        expect(component.topic!.id).toBe(1);
        component.onIdFound(2);
        change(2);
        change(1);
        expect(component.topic!.id).toBe(2);
    });

    it(`does not send an unchanged text`, async () => {
        for (const text of [undefined, ``, `<p>Text</p>`]) {
            open(text);
            component.topicForm!.patchValue({ title: `Other` });
            await component.updateTopic();
            expect(repo.update.calls.mostRecent().args[0].title).toBe(`Other`);
        }
        expect(sentTexts()).toEqual([undefined, undefined, undefined]);
    });

    it(`sends a changed or removed text`, async () => {
        open(`<p>Text</p>`);
        component.topicForm!.patchValue({ text: `<p>New</p>` });
        await component.updateTopic();
        open(`<p>New</p>`);
        component.topicForm!.patchValue({ text: `` });
        await component.updateTopic();
        expect(sentTexts()).toEqual([`<p>New</p>`, ``]);
    });

    it(`can take back a text that was applied before`, async () => {
        open();
        component.topicForm!.patchValue({ text: `<p>Text</p>` });
        await component.applyTopicContent();
        component.topicForm!.patchValue({ text: `` });
        await component.updateTopic();
        expect(sentTexts()).toEqual([`<p>Text</p>`, ``]);
    });

    it(`sends the text again if saving failed`, async () => {
        open();
        component.topicForm!.patchValue({ text: `<p>Text</p>` });
        repo.update.and.rejectWith(new Error(`offline`));
        await expectAsync(component.updateTopic()).toBeRejected();
        await expectAsync(component.updateTopic()).toBeRejected();
        expect(sentTexts()).toEqual([`<p>Text</p>`, `<p>Text</p>`]);
    });
});

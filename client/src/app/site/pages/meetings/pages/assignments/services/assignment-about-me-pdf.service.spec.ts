// Loaded first to resolve a circular import, otherwise this file fails when it runs on its own
import '@app/site/services/operator.service';

import { TestBed } from '@angular/core/testing';
import { HtmlToPdfService } from '@app/gateways/export/html-to-pdf.service';
import { ChoiceService } from '@app/ui/modules/choice-dialog';
import { TranslateService } from '@ngx-translate/core';
import { Content } from 'pdfmake/interfaces';

import { ViewAssignment } from '../view-models/view-assignment';
import { AssignmentAboutMePdfService } from './assignment-about-me-pdf.service';

describe(`AssignmentAboutMePdfService`, () => {
    let service: AssignmentAboutMePdfService;
    let choiceService: jasmine.SpyObj<ChoiceService>;

    const createAssignment = (...texts: string[]): ViewAssignment =>
        ({
            candidates: texts.map((about_me, index) => ({
                meeting_user: { about_me },
                user: { full_name: `Candidate ${index + 1}` }
            }))
        }) as unknown as ViewAssignment;

    beforeEach(() => {
        choiceService = jasmine.createSpyObj<ChoiceService>(`ChoiceService`, [`open`]);
        TestBed.configureTestingModule({
            providers: [
                AssignmentAboutMePdfService,
                { provide: TranslateService, useValue: { instant: (text: string): string => text } },
                { provide: HtmlToPdfService, useValue: { addPlainText: (html: string): object => ({ html }) } },
                { provide: ChoiceService, useValue: choiceService }
            ]
        });
        service = TestBed.inject(AssignmentAboutMePdfService);
    });

    it(`does not ask without any text`, async () => {
        expect(await service.ask([createAssignment(``), createAssignment()])).toBe(false);
        expect(choiceService.open).not.toHaveBeenCalled();
    });

    it(`returns the answer, or null if the dialog is closed`, async () => {
        const assignments = [createAssignment(``), createAssignment(`<p>Text</p>`)];
        choiceService.open.and.resolveTo({ action: `With texts` } as any);
        expect(await service.ask(assignments)).toBe(true);
        choiceService.open.and.resolveTo({ action: `Without texts` } as any);
        expect(await service.ask(assignments)).toBe(false);
        choiceService.open.and.resolveTo(undefined);
        expect(await service.ask(assignments)).toBeNull();
    });

    it(`adds only the candidates with a text, and only when asked for`, () => {
        const assignment = createAssignment(``, `<p>Text</p>`);
        const doc: unknown[] = [`election`];
        service.addTexts(doc as Content[], assignment, false);
        expect(doc).toEqual([`election`]);
        service.addTexts(doc as Content[], assignment, true);
        expect(doc).toEqual([
            `election`,
            [jasmine.objectContaining({ text: `Candidate 2`, style: `heading3` }), { html: `<p>Text</p>` }]
        ]);
    });
});

import { inject, Service } from '@angular/core';
import { HtmlToPdfService } from '@app/gateways/export/html-to-pdf.service';
import { ChoiceService } from '@app/ui/modules/choice-dialog';
import { _, TranslateService } from '@ngx-translate/core';
import { Content } from 'pdfmake/interfaces';

import { UnknownUserLabel } from '../modules/assignment-poll/services/assignment-poll.service';
import { ViewAssignment } from '../view-models/view-assignment';

const WITHOUT_ABOUT_ME = _(`Without texts`);
const WITH_ABOUT_ME = _(`With texts`);

/**
 * Adds the "about me" texts of the candidates to the PDF of an election, if the user wants them.
 */
@Service()
export class AssignmentAboutMePdfService {
    private translate = inject(TranslateService);
    private choiceService = inject(ChoiceService);
    private htmlToPdfService = inject(HtmlToPdfService);

    /**
     * Asks whether the texts should be part of the PDF. Without any text there is nothing to ask.
     *
     * @returns the answer, or null if the dialog was closed without an answer
     */
    public async ask(assignments: ViewAssignment[]): Promise<boolean | null> {
        if (!assignments.some(assignment => assignment.candidates?.some(c => c.meeting_user?.about_me))) {
            return false;
        }
        const answer = await this.choiceService.open({
            title: this.translate.instant(`Include the "About me" texts of the candidates in the PDF?`),
            actions: [WITHOUT_ABOUT_ME, WITH_ABOUT_ME]
        });
        return answer?.action ? answer.action === WITH_ABOUT_ME : null;
    }

    /**
     * Appends the names and texts of all candidates with a text to the document of the election.
     *
     * @param include the answer of `ask`, without it the document stays as it is
     */
    public addTexts(doc: Content[], assignment: ViewAssignment, include: boolean): void {
        const candidates = include ? (assignment.candidates ?? []).filter(c => c.meeting_user?.about_me) : [];
        doc.push(
            ...candidates.map((candidate, index): Content => [
                {
                    text: candidate.user?.full_name || UnknownUserLabel,
                    style: `heading3`,
                    margin: [0, index ? 10 : 20, 0, 5]
                },
                this.htmlToPdfService.addPlainText(candidate.meeting_user.about_me)
            ])
        );
    }
}

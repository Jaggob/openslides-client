import { inject, Service } from '@angular/core';
import { PdfError } from '@app/gateways/export/pdf-document.service';
import { MeetingPdfExportService } from '@app/site/pages/meetings/services/export';
import { MeetingSettingsService } from '@app/site/pages/meetings/services/meeting-settings.service';
import { TranslateService } from '@ngx-translate/core';
import { Content } from 'pdfmake/interfaces';

import { ViewAssignment } from '../view-models/view-assignment';
import { AssignmentAboutMePdfService } from './assignment-about-me-pdf.service';
import { AssignmentPdfService } from './assignment-pdf.service';

/**
 * Controls PDF export for assignments
 */
@Service()
export class AssignmentExportService {
    private translate = inject(TranslateService);
    private assignmentPdfService = inject(AssignmentPdfService);
    private aboutMePdfService = inject(AssignmentAboutMePdfService);
    private pdfDocumentService = inject(MeetingPdfExportService);
    private meetingSettingsService = inject(MeetingSettingsService);

    /**
     * Generates an pdf out of a given assignment and saves it as file
     *
     * @param assignment the assignment to export
     */
    public async exportSingleAssignment(assignment: ViewAssignment): Promise<void> {
        const includeAboutMe = await this.aboutMePdfService.ask([assignment]);
        if (includeAboutMe === null) {
            return;
        }
        const doc = this.assignmentPdfService.assignmentToDocDef(assignment);
        this.aboutMePdfService.addTexts(doc, assignment, includeAboutMe);
        const filename = `${this.translate.instant(`Election`)}_${assignment.title}`;
        const metadata = {
            title: filename
        };
        this.pdfDocumentService.download({ docDefinition: doc, filename, metadata });
    }

    /**
     * Generates a pdf document for a list of assignments
     *
     * @param assignments The list of assignments that should be exported as pdf.
     */
    public async exportMultipleAssignments(assignments: ViewAssignment[]): Promise<void> {
        const includeAboutMe = await this.aboutMePdfService.ask(assignments);
        if (includeAboutMe === null) {
            return;
        }
        const doc = this.createDocOfMultipleAssignments(assignments, includeAboutMe);

        const filename = this.translate.instant(`Elections`);
        const metadata = {
            title: filename
        };
        this.pdfDocumentService.download({ docDefinition: doc, filename, metadata });
    }

    /**
     * Helper to generate from a list of assignments a document for the pdf export.
     *
     * @param assignments The list of assignments
     *
     * @returns doc definition as object
     */
    private createDocOfMultipleAssignments(assignments: ViewAssignment[], includeAboutMe: boolean): Content[] {
        const doc = [];
        const fileList = assignments.map((assignment, index) => {
            try {
                const assignmentDocDef: any = this.assignmentPdfService.assignmentToDocDef(assignment);
                this.aboutMePdfService.addTexts(assignmentDocDef, assignment, includeAboutMe);
                assignmentDocDef[0].id = `${assignment.id}`;
                return index < assignments.length - 1
                    ? [assignmentDocDef, this.pdfDocumentService.getPageBreak()]
                    : [assignmentDocDef];
            } catch (error) {
                const errorText = `${this.translate.instant(`Error during PDF creation of election:`)} ${
                    assignment.title
                }`;
                console.error(`${errorText}\nDebugInfo:\n`, error);
                throw new PdfError(errorText);
            }
        });

        if (assignments.length > 1) {
            doc.push(
                this.pdfDocumentService.createTitle(
                    this.meetingSettingsService.instant(`assignments_export_title`) ?? ``
                ),
                this.pdfDocumentService.createPreamble(
                    this.meetingSettingsService.instant(`assignments_export_preamble`)
                ),
                this.createToc(assignments)
            );
        }

        doc.push(fileList);
        return doc;
    }

    /**
     * Function to create the 'Table of contents'
     *
     * @param assignments All the assignments, who should be exported as PDF.
     *
     * @returns The toc as
     */
    private createToc(assignments: ViewAssignment[]): Content[] {
        const toc = [];
        const tocTitle = {
            text: this.translate.instant(`Table of contents`),
            style: `heading2`
        };

        const tocBody = assignments.map((assignment, index) =>
            this.pdfDocumentService.createTocLine({
                identifier: `${index + 1}`,
                title: assignment.title,
                pageReference: `${assignment.id}`
            })
        );
        toc.push(this.pdfDocumentService.createTocTableDef({ tocBody }));

        return [tocTitle, toc, this.pdfDocumentService.getPageBreak()];
    }
}

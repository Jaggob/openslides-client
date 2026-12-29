// Loaded first because of circular imports between the repositories and the operator service.
import '@app/gateways/repositories/meeting_user';

import { AgendaItem } from '@app/domain/models/agenda/agenda-item';

import { ViewAgendaItem } from './view-agenda-item';

describe(`ViewAgendaItem`, () => {
    const hasContent = (contentObject?: object): boolean => {
        const item = new ViewAgendaItem(new AgendaItem({ id: 1 }));
        Object.defineProperty(item, `content_object`, { value: contentObject });
        return item.hasContent;
    };

    it(`has content with a text, a description, changed paragraphs or attachments`, () => {
        expect(hasContent({ text: `<p>Text</p>` })).toBeTrue();
        expect(hasContent({ description: `<p>Text</p>` })).toBeTrue();
        expect(hasContent({ amendment_paragraphs: { 0: `<p>Text</p>` } })).toBeTrue();
        expect(hasContent({ attachment_meeting_mediafile_ids: [1] })).toBeTrue();
    });

    it(`has no content with just a title`, () => {
        expect(hasContent({ title: `Title`, text: `<p></p>`, attachment_meeting_mediafile_ids: [] })).toBeFalse();
        expect(hasContent()).toBeFalse();
    });
});

import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { RouterModule } from '@angular/router';
import { OpenSlidesTranslationModule } from '@app/site/modules/translations';
import { DirectivesModule } from '@app/ui/directives';
import { EditorModule } from '@app/ui/modules/editor';
import { HeadBarModule } from '@app/ui/modules/head-bar';
import { IconContainerComponent } from '@app/ui/modules/icon-container';
import { PipesModule } from '@app/ui/pipes/pipes.module';

import { MeetingsComponentCollectorModule } from '../../../../modules/meetings-component-collector/meetings-component-collector.module';
import { CandidacyProjectionPipe } from '../../pipes/candidacy-projection.pipe';
import { AssignmentCommonServiceModule } from '../../services/assignment-common-service.module';
import { AssignmentCandidateDetailRoutingModule } from './assignment-candidate-detail-routing.module';
import { AssignmentCandidateDetailComponent } from './components/assignment-candidate-detail/assignment-candidate-detail.component';

@NgModule({
    declarations: [AssignmentCandidateDetailComponent],
    imports: [
        CommonModule,
        RouterModule,
        AssignmentCandidateDetailRoutingModule,
        AssignmentCommonServiceModule,
        CandidacyProjectionPipe,
        MatButtonModule,
        MatCardModule,
        MatIconModule,
        MatMenuModule,
        MeetingsComponentCollectorModule,
        PipesModule,
        DirectivesModule,
        EditorModule,
        ReactiveFormsModule,
        HeadBarModule,
        IconContainerComponent,
        OpenSlidesTranslationModule
    ]
})
export class AssignmentCandidateDetailModule {}

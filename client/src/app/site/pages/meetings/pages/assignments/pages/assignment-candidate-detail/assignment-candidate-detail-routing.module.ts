import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { AssignmentCandidateDetailComponent } from './components/assignment-candidate-detail/assignment-candidate-detail.component';

const routes: Routes = [
    {
        path: ``,
        component: AssignmentCandidateDetailComponent
    }
];

@NgModule({
    imports: [RouterModule.forChild(routes)],
    exports: [RouterModule]
})
export class AssignmentCandidateDetailRoutingModule {}

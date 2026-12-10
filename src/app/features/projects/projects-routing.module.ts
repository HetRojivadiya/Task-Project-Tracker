import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { projectIdGuard } from '../../core/guards/project-id.guard';
import { ProjectDetailComponent } from './pages/project-detail/project-detail.component';
import { ProjectListComponent } from './pages/project-list/project-list.component';

const routes: Routes = [
  { path: '', component: ProjectListComponent },
  { path: ':userId', component: ProjectDetailComponent, canActivate: [projectIdGuard] },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ProjectsRoutingModule {}

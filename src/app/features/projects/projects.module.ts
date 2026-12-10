import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { ProjectCardComponent } from './components/project-card/project-card.component';
import { ProjectDetailComponent } from './pages/project-detail/project-detail.component';
import { ProjectListComponent } from './pages/project-list/project-list.component';
import { ProjectsRoutingModule } from './projects-routing.module';
import { TasksModule } from '../tasks/tasks.module';
import { SharedModule } from '../../shared/shared.module';

@NgModule({
  declarations: [ProjectCardComponent, ProjectDetailComponent, ProjectListComponent],
  imports: [CommonModule, ProjectsRoutingModule, TasksModule, SharedModule],
})
export class ProjectsModule {}

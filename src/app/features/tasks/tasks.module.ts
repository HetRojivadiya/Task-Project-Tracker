import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { SharedModule } from '../../shared/shared.module';
import { TaskCardComponent } from './components/task-card/task-card.component';
import { TaskFormComponent } from './pages/task-form/task-form.component';

@NgModule({
  declarations: [TaskCardComponent, TaskFormComponent],
  imports: [CommonModule, ReactiveFormsModule, SharedModule],
  exports: [TaskCardComponent, TaskFormComponent],
})
export class TasksModule {}

import { Component, Input } from '@angular/core';
import { Project } from '../../models/project.model';

@Component({
  selector: 'app-project-card',
  templateUrl: './project-card.component.html',
  styleUrl: './project-card.component.scss',
  standalone: false,
})
export class ProjectCardComponent {
  @Input({ required: true }) project!: Project;

  get completionPercent(): number {
    return this.project.taskCount === 0
      ? 0
      : Math.round((this.project.completedTaskCount / this.project.taskCount) * 100);
  }
}

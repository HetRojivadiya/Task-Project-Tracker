import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, map, of, startWith } from 'rxjs';
import { TrackerApiService } from '../../../../core/services/tracker-api.service';
import { Project } from '../../../projects/models/project.model';

interface TaskStatusSummary {
  label: string;
  count: number;
  percent: number;
  tone: 'neutral' | 'progress' | 'success';
}

interface ProjectSnapshot {
  project: Project;
  completionPercent: number;
}

interface DashboardStats {
  totalProjects: number;
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  completionPercent: number;
  statusSummary: TaskStatusSummary[];
  projectSnapshot: ProjectSnapshot[];
}

interface DashboardViewModel {
  loading: boolean;
  errorMessage: string | null;
  stats: DashboardStats | null;
}

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
  standalone: false,
})
export class DashboardComponent {
  private readonly trackerApi = inject(TrackerApiService);
  private readonly router = inject(Router);

  viewModel$!: Observable<DashboardViewModel>;

  constructor() {
    this.loadStats();
  }

  loadStats(): void {
    this.viewModel$ = this.trackerApi.getProjects().pipe(
      map((projects): DashboardViewModel => ({
        loading: false,
        errorMessage: null,
        stats: this.buildStats(projects),
      })),
      catchError(() => {
        return of({
          loading: false,
          errorMessage: 'Dashboard statistics could not be loaded. Try again.',
          stats: null,
        });
      }),
      startWith({ loading: true, errorMessage: null, stats: null }),
    );
  }

  openProjects(): void {
    void this.router.navigate(['/projects']);
  }

  private buildStats(projects: Project[]): DashboardStats {
    const totalTasks = projects.reduce((total, project) => total + project.taskCount, 0);
    const completedTasks = projects.reduce((total, project) => total + project.completedTaskCount, 0);
    const notStartedTasks = projects
      .filter((project) => project.status === 'not-started')
      .reduce((total, project) => total + project.taskCount, 0);
    const inProgressTasks = totalTasks - notStartedTasks - completedTasks;
    const percent = (count: number) => (totalTasks === 0 ? 0 : Math.round((count / totalTasks) * 100));

    return {
      totalProjects: projects.length,
      totalTasks,
      completedTasks,
      pendingTasks: totalTasks - completedTasks,
      completionPercent: totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100),
      statusSummary: [
        { label: 'Not started', count: notStartedTasks, percent: percent(notStartedTasks), tone: 'neutral' },
        { label: 'In progress', count: inProgressTasks, percent: percent(inProgressTasks), tone: 'progress' },
        { label: 'Completed', count: completedTasks, percent: percent(completedTasks), tone: 'success' },
      ],
      projectSnapshot: projects.slice(0, 4).map((project) => ({
        project,
        completionPercent: project.taskCount === 0
          ? 0
          : Math.round((project.completedTaskCount / project.taskCount) * 100),
      })),
    };
  }
}

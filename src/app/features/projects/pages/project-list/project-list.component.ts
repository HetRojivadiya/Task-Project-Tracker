import { Component, inject } from '@angular/core';
import { Observable, catchError, map, of, startWith } from 'rxjs';
import { Project } from '../../models/project.model';
import { TrackerApiService } from '../../../../core/services/tracker-api.service';

interface ProjectListViewModel {
  projects: Project[];
  loading: boolean;
  errorMessage: string | null;
}

@Component({
  selector: 'app-project-list',
  templateUrl: './project-list.component.html',
  styleUrl: './project-list.component.scss',
  standalone: false,
})
export class ProjectListComponent {
  private readonly trackerApi = inject(TrackerApiService);

  viewModel$!: Observable<ProjectListViewModel>;
  searchTerm = '';

  constructor() {
    this.loadProjects();
  }

  loadProjects(): void {
    this.viewModel$ = this.trackerApi.getProjects().pipe(
      map((projects): ProjectListViewModel => ({ projects, loading: false, errorMessage: null })),
      catchError(() => {
        return of({
          projects: [],
          loading: false,
          errorMessage: 'Projects could not be loaded. Check your connection and try again.',
        });
      }),
      startWith({ projects: [], loading: true, errorMessage: null }),
    );
  }

  setSearchTerm(event: Event): void {
    this.searchTerm = (event.target as HTMLInputElement).value.trim().toLowerCase();
  }

  filteredProjects(projects: Project[]): Project[] {
    if (!this.searchTerm) {
      return projects;
    }

    return projects.filter((project) =>
      `${project.name} ${project.userId}`.toLowerCase().includes(this.searchTerm),
    );
  }
}

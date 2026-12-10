import { Component, ViewChild, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import {
  Observable,
  Subject,
  catchError,
  distinctUntilChanged,
  map,
  merge,
  of,
  shareReplay,
  startWith,
  switchMap,
  take,
} from 'rxjs';
import { TrackerApiService } from '../../../../core/services/tracker-api.service';
import { TaskFormComponent } from '../../../tasks/pages/task-form/task-form.component';
import { Task, TaskDraft, TaskPage } from '../../../tasks/models/task.model';

interface ProjectDetailViewModel {
  userId: number;
  page: number;
  pageSize: number;
  tasks: Task[];
  total: number;
  totalPages: number;
  firstItem: number;
  lastItem: number;
  loading: boolean;
  error: ProjectDetailError | null;
}

interface ProjectDetailError {
  title: string;
  message: string;
  code: string;
  retryable: boolean;
}

@Component({
  selector: 'app-project-detail',
  templateUrl: './project-detail.component.html',
  styleUrl: './project-detail.component.scss',
  standalone: false,
})
export class ProjectDetailComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly trackerApi = inject(TrackerApiService);
  private readonly pageRequests = new Subject<number>();
  private lastKnownTotal = 0;
  private readonly taskChangesAwaitingRefresh = new Set<string>();
  private readonly deletionsAwaitingRefresh = new Set<string>();
  @ViewChild(TaskFormComponent) private taskForm?: TaskFormComponent;

  readonly pageSize = 6;
  currentPage = 0;
  currentUserId = 0;
  creatingTask = false;
  showTaskForm = false;
  createErrorMessage: string | null = null;
  taskActionError: string | null = null;
  deleteConfirmationId: string | null = null;
  optimisticDeletedCount = 0;
  readonly pendingTaskIds = new Set<string>();
  readonly hiddenTaskIds = new Set<string>();
  readonly optimisticTaskOverrides = new Map<string, Task>();
  readonly viewModel$: Observable<ProjectDetailViewModel> = this.route.paramMap.pipe(
    map((params) => Number(params.get('userId'))),
    distinctUntilChanged(),
    switchMap((userId) => {
      this.currentUserId = userId;
      this.currentPage = 0;
      this.lastKnownTotal = 0;
      this.showTaskForm = false;
      this.createErrorMessage = null;
      this.clearTaskActionState();

      if (!Number.isInteger(userId) || userId < 1) {
        return of(this.createErrorViewModel(0, 0, {
          title: 'Invalid project ID',
          message: 'The project ID in this address is not valid.',
          code: 'INVALID_PROJECT_ID',
          retryable: false,
        }));
      }

      return this.trackerApi.getProjects().pipe(
        take(1),
        switchMap((projects) => {
          if (!projects.some((project) => project.userId === userId)) {
            return of(this.createErrorViewModel(userId, 0, {
              title: 'Project not found',
              message: `No project exists for User ${userId}. Check the address or return to Projects.`,
              code: `Error 404 · GET /todos/user/${userId}`,
              retryable: false,
            }));
          }

          return this.loadTaskPages(userId);
        }),
        catchError((error: unknown) =>
          of(this.createErrorViewModel(userId, 0, {
            title: 'Couldn’t load project',
            message: 'Something went wrong while checking project information.',
            code: this.getErrorCode(error, 'GET /todos?limit=0'),
            retryable: false,
          })),
        ),
      );
    }),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  goToPage(page: number, total: number): void {
    const lastPage = Math.max(0, Math.ceil(total / this.pageSize) - 1);
    const requestedPage = Math.min(Math.max(page, 0), lastPage);

    if (requestedPage === this.currentPage) {
      return;
    }

    this.currentPage = requestedPage;
    this.pageRequests.next(requestedPage);
  }

  retryPage(): void {
    this.pageRequests.next(this.currentPage);
  }

  toggleTaskForm(): void {
    this.showTaskForm = !this.showTaskForm;
  }

  pageNumbers(totalPages: number): number[] {
    return Array.from({ length: totalPages }, (_, page) => page);
  }

  displayTask(task: Task): Task {
    return this.optimisticTaskOverrides.get(String(task.id)) ?? task;
  }

  isTaskHidden(task: Task): boolean {
    return this.hiddenTaskIds.has(String(task.id));
  }

  isTaskProcessing(task: Task): boolean {
    return this.pendingTaskIds.has(String(task.id));
  }

  isDeleteConfirmationOpen(task: Task): boolean {
    return this.deleteConfirmationId === String(task.id);
  }

  displayTotal(total: number): number {
    return Math.max(0, total + this.optimisticDeletedCount);
  }

  displayPageCount(total: number): number {
    return Math.ceil(this.displayTotal(total) / this.pageSize);
  }

  displayLastItem(viewModel: ProjectDetailViewModel): number {
    return Math.min(viewModel.lastItem, this.displayTotal(viewModel.total));
  }

  toggleTask(task: Task): void {
    const id = String(task.id);
    if (this.pendingTaskIds.has(id)) {
      return;
    }

    const updatedTask = { ...task, completed: !task.completed };
    this.taskActionError = null;
    this.pendingTaskIds.add(id);
    this.optimisticTaskOverrides.set(id, updatedTask);

    this.trackerApi
      .updateTaskCompletion(task, updatedTask.completed, false)
      .subscribe({
        next: () => {
          this.pendingTaskIds.delete(id);
          if (task.userId === this.currentUserId) {
            this.taskChangesAwaitingRefresh.add(id);
            this.pageRequests.next(this.currentPage);
          }
        },
        error: () => {
          this.pendingTaskIds.delete(id);
          this.optimisticTaskOverrides.delete(id);
          if (task.userId === this.currentUserId) {
            this.taskActionError = 'Task update failed. The previous status was restored.';
            this.pageRequests.next(this.currentPage);
          }
        },
      });
  }

  requestTaskDelete(task: Task): void {
    this.deleteConfirmationId = String(task.id);
  }

  cancelTaskDelete(): void {
    this.deleteConfirmationId = null;
  }

  confirmTaskDelete(task: Task): void {
    const id = String(task.id);
    if (this.pendingTaskIds.has(id)) {
      return;
    }

    this.taskActionError = null;
    this.pendingTaskIds.add(id);
    this.hiddenTaskIds.add(id);
    this.optimisticDeletedCount -= 1;
    this.deleteConfirmationId = null;

    this.trackerApi.deleteTask(task, false).subscribe({
      next: () => {
        this.pendingTaskIds.delete(id);
        if (task.userId !== this.currentUserId) {
          return;
        }

        this.deletionsAwaitingRefresh.add(id);
        const totalAfterDelete = Math.max(0, this.lastKnownTotal - 1);
        const lastPage = Math.max(0, Math.ceil(totalAfterDelete / this.pageSize) - 1);
        this.currentPage = Math.min(this.currentPage, lastPage);
        this.pageRequests.next(this.currentPage);
      },
      error: () => {
        this.pendingTaskIds.delete(id);
        if (task.userId === this.currentUserId) {
          this.hiddenTaskIds.delete(id);
          this.optimisticDeletedCount += 1;
          this.taskActionError = 'Task could not be deleted. It has been restored.';
          this.pageRequests.next(this.currentPage);
        }
      },
    });
  }

  addTask(draft: TaskDraft): void {
    this.creatingTask = true;
    this.createErrorMessage = null;

    this.trackerApi.addTask(draft).subscribe({
      next: () => {
        this.creatingTask = false;
        if (this.currentUserId !== draft.userId) {
          return;
        }

        this.taskForm?.resetForm();
        this.showTaskForm = false;
        this.currentPage = 0;
        this.pageRequests.next(0);
      },
      error: () => {
        this.creatingTask = false;
        if (this.currentUserId === draft.userId) {
          this.createErrorMessage = 'Task could not be added. Your form values are still here; try again.';
        }
      },
    });
  }

  private createLoadedViewModel(userId: number, page: number, result: TaskPage): ProjectDetailViewModel {
    const totalPages = Math.ceil(result.total / this.pageSize);
    const firstItem = result.total === 0 ? 0 : result.skip + 1;

    return {
      userId,
      page,
      pageSize: this.pageSize,
      tasks: result.tasks,
      total: result.total,
      totalPages,
      firstItem,
      lastItem: Math.min(result.skip + result.tasks.length, result.total),
      loading: false,
      error: null,
    };
  }

  private clearTaskActionState(): void {
    this.taskActionError = null;
    this.deleteConfirmationId = null;
    this.optimisticDeletedCount = 0;
    this.pendingTaskIds.clear();
    this.hiddenTaskIds.clear();
    this.optimisticTaskOverrides.clear();
    this.taskChangesAwaitingRefresh.clear();
    this.deletionsAwaitingRefresh.clear();
  }

  private createLoadingViewModel(userId: number, page: number): ProjectDetailViewModel {
    const totalPages = Math.ceil(this.lastKnownTotal / this.pageSize);

    return {
      userId,
      page,
      pageSize: this.pageSize,
      tasks: [],
      total: this.lastKnownTotal,
      totalPages,
      firstItem: this.lastKnownTotal === 0 ? 0 : page * this.pageSize + 1,
      lastItem: Math.min((page + 1) * this.pageSize, this.lastKnownTotal),
      loading: true,
      error: null,
    };
  }

  private createErrorViewModel(userId: number, page: number, error: ProjectDetailError): ProjectDetailViewModel {
    const totalPages = Math.ceil(this.lastKnownTotal / this.pageSize);

    return {
      userId,
      page,
      pageSize: this.pageSize,
      tasks: [],
      total: this.lastKnownTotal,
      totalPages,
      firstItem: 0,
      lastItem: 0,
      loading: false,
      error,
    };
  }

  private loadTaskPages(userId: number): Observable<ProjectDetailViewModel> {
    return merge(of(0), this.pageRequests).pipe(
      switchMap((page) =>
        this.trackerApi.getProjectTasks(userId, this.pageSize, page * this.pageSize).pipe(
          map((result) => {
            this.lastKnownTotal = result.total;
            for (const id of this.taskChangesAwaitingRefresh) {
              this.optimisticTaskOverrides.delete(id);
            }
            this.taskChangesAwaitingRefresh.clear();
            for (const id of this.deletionsAwaitingRefresh) {
              this.hiddenTaskIds.delete(id);
              this.optimisticDeletedCount += 1;
            }
            this.deletionsAwaitingRefresh.clear();
            return this.createLoadedViewModel(userId, page, result);
          }),
          startWith(this.createLoadingViewModel(userId, page)),
          catchError((error: unknown) =>
            of(this.createErrorViewModel(userId, page, {
              title: 'Couldn’t load tasks',
              message: 'Something went wrong while fetching tasks from the server. Check your connection and try again.',
              code: this.getErrorCode(
                error,
                `GET /todos/user/${userId}?limit=${this.pageSize}&skip=${page * this.pageSize}`,
              ),
              retryable: true,
            })),
          ),
        ),
      ),
    );
  }

  private getErrorCode(error: unknown, request: string): string {
    const status = error instanceof HttpErrorResponse ? error.status : 'unknown';
    return `Error ${status} · ${request}`;
  }
}

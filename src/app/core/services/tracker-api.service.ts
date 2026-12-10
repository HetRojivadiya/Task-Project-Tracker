import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable, combineLatest, map, shareReplay, catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Project, ProjectStatus } from '../../features/projects/models/project.model';
import { Task, TaskDraft, TaskPage } from '../../features/tasks/models/task.model';

interface TodoMetadata {
  userId: number;
  completed: boolean;
}

interface TodoDto {
  id: number;
  todo: string;
  completed: boolean;
  userId: number;
}

interface TodoListResponse<T> {
  todos: T[];
  total: number;
  skip: number;
  limit: number;
}

interface TaskOverride {
  task: Task;
  originalCompleted: boolean;
}

interface DeletedTask {
  task: Task;
  originalCompleted: boolean;
  serverIndex: number;
}

@Injectable({ providedIn: 'root' })
export class TrackerApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;
  private projects$?: Observable<Project[]>;
  private projectMetadata$?: Observable<Project[]>;
  private readonly createdTasks$ = new BehaviorSubject<Task[]>([]);
  private readonly taskOverrides$ = new BehaviorSubject<Map<string, TaskOverride>>(new Map());
  private readonly deletedServerTasks$ = new BehaviorSubject<Map<string, DeletedTask>>(new Map());
  private readonly serverTaskIndices = new Map<string, number>();
  private localTaskSequence = 0;

  getProjects(): Observable<Project[]> {
    if (this.projects$) {
      return this.projects$;
    }

    this.projects$ = combineLatest([
      this.getProjectMetadata(),
      this.createdTasks$,
      this.taskOverrides$,
      this.deletedServerTasks$,
    ]).pipe(
      map(([projects, createdTasks, taskOverrides, deletedTasks]) =>
        projects.map((project) => {
          const additions = createdTasks.filter((task) => task.userId === project.userId);
          const overrides = Array.from(taskOverrides.values()).filter(
            ({ task }) => task.userId === project.userId,
          );
          const deletions = Array.from(deletedTasks.values()).filter(
            ({ task }) => task.userId === project.userId,
          );
          const taskCount = project.taskCount + additions.length - deletions.length;
          const completedTaskCount =
            project.completedTaskCount +
            additions.filter((task) => task.completed).length +
            overrides.reduce(
              (count, { task, originalCompleted }) =>
                count + Number(task.completed) - Number(originalCompleted),
              0,
            ) -
            deletions.filter(({ originalCompleted }) => originalCompleted).length;

          return {
            ...project,
            taskCount,
            completedTaskCount,
            pendingTaskCount: taskCount - completedTaskCount,
            status: this.getProjectStatus(taskCount, completedTaskCount),
          };
        }),
      ),
      shareReplay({ bufferSize: 1, refCount: false }),
    );

    return this.projects$;
  }

  private getProjectMetadata(): Observable<Project[]> {
    if (this.projectMetadata$) {
      return this.projectMetadata$;
    }

    const params = new HttpParams().set('limit', 0).set('select', 'userId,completed');

    this.projectMetadata$ = this.http
      .get<TodoListResponse<TodoMetadata>>(`${this.baseUrl}/todos`, { params })
      .pipe(
        map(({ todos }) => this.groupProjects(todos)),
        shareReplay({ bufferSize: 1, refCount: false }),
      );

    return this.projectMetadata$;
  }

  getProjectTasks(userId: number, limit: number, skip: number): Observable<TaskPage> {
    const localTasks = this.getCreatedTasks(userId);
    const localPageTasks = localTasks.slice(skip, skip + limit);
    const deletedTasks = Array.from(this.deletedServerTasks$.value.entries()).filter(
      ([, deleted]) => deleted.task.userId === userId,
    );
    const deletedIndices = deletedTasks.map(([, deleted]) => deleted.serverIndex).sort((a, b) => a - b);
    const serverSkip = this.getOriginalServerSkip(Math.max(0, skip - localTasks.length), deletedIndices);
    const serverLimit = Math.max(1, limit - localPageTasks.length + deletedIndices.length);
    const params = new HttpParams().set('limit', serverLimit).set('skip', serverSkip);

    return this.http
      .get<TodoListResponse<TodoDto>>(`${this.baseUrl}/todos/user/${userId}`, { params })
      .pipe(
        map(({ todos, total }) => {
          const deletedIds = new Set(deletedTasks.map(([id]) => id));
          const overrides = this.taskOverrides$.value;
          const serverTasks = todos
            .map((todo, index) => {
              const task = this.toTask(todo);
              const key = String(task.id);
              this.serverTaskIndices.set(key, serverSkip + index);
              return overrides.get(key)?.task ?? task;
            })
            .filter((task) => !deletedIds.has(String(task.id)));

          return {
            tasks: [...localPageTasks, ...serverTasks].slice(0, limit),
            total: total + localTasks.length - deletedTasks.length,
            skip,
            limit,
          };
        }),
      );
  }

  addTask(draft: TaskDraft): Observable<Task> {
    const localId = `local-${draft.userId}-${++this.localTaskSequence}`;
    const task: Task = { ...draft, id: localId };

    return this.http
      .post<TodoDto>(`${this.baseUrl}/todos/add`, {
        todo: draft.title,
        completed: draft.completed,
        userId: draft.userId,
      })
      .pipe(
        map((response) => {
          const createdTask = { ...task, apiId: response.id };
          this.createdTasks$.next([createdTask, ...this.createdTasks$.value]);
          return createdTask;
        }),
      );
  }

  updateTaskCompletion(task: Task, completed: boolean, simulateFailure: boolean): Observable<Task> {
    const key = String(task.id);
    const localTasks = this.createdTasks$.value;
    const localIndex = localTasks.findIndex((item) => String(item.id) === key);
    const existingOverride = this.taskOverrides$.value.get(key);
    const previousTask = existingOverride?.task ?? task;
    const updatedTask = { ...previousTask, completed };

    if (localIndex >= 0) {
      this.createdTasks$.next(
        localTasks.map((item) => (String(item.id) === key ? updatedTask : item)),
      );
    } else {
      const overrides = new Map(this.taskOverrides$.value);
      overrides.set(key, {
        task: updatedTask,
        originalCompleted: existingOverride?.originalCompleted ?? task.completed,
      });
      this.taskOverrides$.next(overrides);
    }

    const url = simulateFailure
      ? `${this.baseUrl}/http/500`
      : `${this.baseUrl}/todos/${task.apiId ?? task.id}`;

    return this.http.put<TodoDto>(url, { completed }).pipe(
      map(() => updatedTask),
      catchError((error: unknown) => {
        if (localIndex >= 0) {
          this.createdTasks$.next(
            this.createdTasks$.value.map((item) => (String(item.id) === key ? previousTask : item)),
          );
        } else {
          const overrides = new Map(this.taskOverrides$.value);
          if (existingOverride) {
            overrides.set(key, existingOverride);
          } else {
            overrides.delete(key);
          }
          this.taskOverrides$.next(overrides);
        }
        return throwError(() => error);
      }),
    );
  }

  deleteTask(task: Task, simulateFailure: boolean): Observable<void> {
    const key = String(task.id);
    const localTasks = this.createdTasks$.value;
    const localIndex = localTasks.findIndex((item) => String(item.id) === key);
    const existingOverride = this.taskOverrides$.value.get(key);
    const previousDeleted = this.deletedServerTasks$.value.get(key);

    if (localIndex >= 0) {
      this.createdTasks$.next(localTasks.filter((item) => String(item.id) !== key));
    } else {
      const deletedTasks = new Map(this.deletedServerTasks$.value);
      deletedTasks.set(key, {
        task,
        originalCompleted: existingOverride?.originalCompleted ?? task.completed,
        serverIndex: this.serverTaskIndices.get(key) ?? 0,
      });
      this.deletedServerTasks$.next(deletedTasks);
      const overrides = new Map(this.taskOverrides$.value);
      overrides.delete(key);
      this.taskOverrides$.next(overrides);
    }

    const url = simulateFailure
      ? `${this.baseUrl}/http/500`
      : `${this.baseUrl}/todos/${task.apiId ?? task.id}`;

    return this.http.delete<void>(url).pipe(
      catchError((error: unknown) => {
        if (localIndex >= 0) {
          if (!this.createdTasks$.value.some((item) => String(item.id) === key)) {
            this.createdTasks$.next([task, ...this.createdTasks$.value]);
          }
        } else {
          const deletedTasks = new Map(this.deletedServerTasks$.value);
          if (previousDeleted) {
            deletedTasks.set(key, previousDeleted);
          } else {
            deletedTasks.delete(key);
          }
          this.deletedServerTasks$.next(deletedTasks);

          const overrides = new Map(this.taskOverrides$.value);
          if (existingOverride) {
            overrides.set(key, existingOverride);
          }
          this.taskOverrides$.next(overrides);
        }
        return throwError(() => error);
      }),
    );
  }

  private getCreatedTasks(userId: number): Task[] {
    return this.createdTasks$.value.filter((task) => task.userId === userId);
  }

  private getOriginalServerSkip(desiredSkip: number, deletedIndices: number[]): number {
    let originalSkip = desiredSkip;
    for (const deletedIndex of deletedIndices) {
      if (deletedIndex <= originalSkip) {
        originalSkip += 1;
      } else {
        break;
      }
    }
    return originalSkip;
  }

  private groupProjects(todos: TodoMetadata[]): Project[] {
    const projects = new Map<number, { taskCount: number; completedTaskCount: number }>();

    for (const todo of todos) {
      const project = projects.get(todo.userId) ?? { taskCount: 0, completedTaskCount: 0 };
      project.taskCount += 1;
      project.completedTaskCount += Number(todo.completed);
      projects.set(todo.userId, project);
    }

    return Array.from(projects, ([userId, counts]) => ({
      userId,
      name: `Project — User ${userId}`,
      taskCount: counts.taskCount,
      completedTaskCount: counts.completedTaskCount,
      pendingTaskCount: counts.taskCount - counts.completedTaskCount,
      status: this.getProjectStatus(counts.taskCount, counts.completedTaskCount),
    })).sort((a, b) => a.userId - b.userId);
  }

  private getProjectStatus(taskCount: number, completedTaskCount: number): ProjectStatus {
    if (taskCount > 0 && completedTaskCount === taskCount) {
      return 'completed';
    }

    return completedTaskCount > 0 ? 'in-progress' : 'not-started';
  }

  private toTask(todo: TodoDto): Task {
    return {
      id: todo.id,
      title: todo.todo,
      completed: todo.completed,
      userId: todo.userId,
    };
  }
}

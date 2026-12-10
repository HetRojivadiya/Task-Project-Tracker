export type TaskPriority = 'low' | 'medium' | 'high';

export interface TaskDraft {
  title: string;
  completed: boolean;
  userId: number;
  dueDate: string;
  priority: TaskPriority;
}

export interface Task {
  /** API tasks use numeric IDs; locally-created tasks may use client-generated IDs. */
  id: number | string;
  /** DummyJSON's ID for writes; local state is always keyed by `id`. */
  apiId?: number;
  title: string;
  completed: boolean;
  userId: number;
  dueDate?: string;
  priority?: TaskPriority;
}

export interface TaskPage {
  tasks: Task[];
  total: number;
  skip: number;
  limit: number;
}

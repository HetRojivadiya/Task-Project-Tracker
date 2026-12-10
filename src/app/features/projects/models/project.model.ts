export type ProjectStatus = 'not-started' | 'in-progress' | 'completed';

export interface Project {
  userId: number;
  name: string;
  taskCount: number;
  completedTaskCount: number;
  pendingTaskCount: number;
  status: ProjectStatus;
}

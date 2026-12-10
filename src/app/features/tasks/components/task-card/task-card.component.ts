import { Component, EventEmitter, Input, Output } from '@angular/core';
import { Task } from '../../models/task.model';

@Component({
  selector: 'app-task-card',
  templateUrl: './task-card.component.html',
  styleUrl: './task-card.component.scss',
  standalone: false,
})
export class TaskCardComponent {
  @Input({ required: true }) task!: Task;
  @Input() processing = false;
  @Input() actionsDisabled = false;
  @Input() confirmDelete = false;

  @Output() toggleCompletion = new EventEmitter<Task>();
  @Output() requestDelete = new EventEmitter<Task>();
  @Output() confirmDeleteTask = new EventEmitter<Task>();
  @Output() cancelDelete = new EventEmitter<void>();

  get isOverdue(): boolean {
    if (!this.task.dueDate || this.task.completed) {
      return false;
    }

    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const today = `${now.getFullYear()}-${month}-${day}`;
    return this.task.dueDate < today;
  }
}

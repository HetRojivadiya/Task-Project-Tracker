import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { AbstractControl, FormBuilder, ValidationErrors, Validators } from '@angular/forms';
import { TaskDraft, TaskPriority } from '../../models/task.model';

function trimmedMinLength(minimumLength: number) {
  return (control: AbstractControl): ValidationErrors | null => {
    const actualLength = control.value.trim().length;
    if (actualLength === 0) {
      return { trimmedRequired: true };
    }

    return actualLength < minimumLength
      ? { trimmedMinLength: { requiredLength: minimumLength, actualLength } }
      : null;
  };
}

function notInPast(control: AbstractControl): ValidationErrors | null {
  return control.value && control.value < todayDate() ? { pastDate: true } : null;
}

function todayDate(): string {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

@Component({
  selector: 'app-task-form',
  templateUrl: './task-form.component.html',
  styleUrl: './task-form.component.scss',
  standalone: false,
})
export class TaskFormComponent {
  private readonly formBuilder = inject(FormBuilder);

  @Input({ required: true }) userId!: number;
  @Input() submitting = false;
  @Input() errorMessage: string | null = null;
  @Output() taskSubmit = new EventEmitter<TaskDraft>();
  @Output() dismiss = new EventEmitter<void>();

  readonly minDate = todayDate();
  readonly priorities: TaskPriority[] = ['low', 'medium', 'high'];
  readonly form = this.formBuilder.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(3), trimmedMinLength(3)]],
    dueDate: ['', [Validators.required, notInPast]],
    priority: ['medium' as TaskPriority, Validators.required],
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    this.taskSubmit.emit({
      title: value.title.trim(),
      dueDate: value.dueDate,
      priority: value.priority,
      completed: false,
      userId: this.userId,
    });
  }

  resetForm(): void {
    this.form.reset({ title: '', dueDate: '', priority: 'medium' });
  }

  selectPriority(priority: TaskPriority): void {
    this.form.controls.priority.setValue(priority);
    this.form.controls.priority.markAsDirty();
  }
}

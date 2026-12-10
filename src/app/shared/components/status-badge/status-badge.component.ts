import { Component, Input } from '@angular/core';

export type StatusBadgeTone = 'neutral' | 'success' | 'warning' | 'low' | 'medium' | 'high';

@Component({
  selector: 'app-status-badge',
  templateUrl: './status-badge.component.html',
  styleUrl: './status-badge.component.scss',
  standalone: false,
})
export class StatusBadgeComponent {
  @Input({ required: true }) label!: string;
  @Input() tone: StatusBadgeTone = 'neutral';
  @Input() compact = false;
}

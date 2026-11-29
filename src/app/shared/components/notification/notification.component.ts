import { Component } from '@angular/core';
import { IonIcon } from '@ionic/angular';

@Component({
  styleUrl: './notification.component.scss',
  templateUrl: './notification.component.html',
  selector: 'app-notification',
  standalone: true,
  imports: [IonIcon],
})
export class NotificationComponent {}

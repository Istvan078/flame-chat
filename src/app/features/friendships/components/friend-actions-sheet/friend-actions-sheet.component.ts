import { Component, inject, Input } from '@angular/core';
import { ModalController } from '@ionic/angular';
import { ProfileSummary } from 'src/app/features/people/profile.model';
import { IonicModule } from 'src/app/shared/ionic.module';

export type FriendAction = 'profile' | 'remove' | 'block';

@Component({
  selector: 'app-friend-actions-sheet',
  imports: [IonicModule],
  templateUrl: './friend-actions-sheet.component.html',
  styleUrl: './friend-actions-sheet.component.scss',
})
export class FriendActionsSheetComponent {
  private readonly modalCtrl = inject(ModalController);

  @Input({ required: true }) friend!: ProfileSummary;

  selectAction(action: FriendAction): void {
    void this.modalCtrl.dismiss(action, 'select');
  }

  cancel(): void {
    void this.modalCtrl.dismiss(undefined, 'cancel');
  }
}

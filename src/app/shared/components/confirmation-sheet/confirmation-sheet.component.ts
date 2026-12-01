import { Component, inject, Input } from '@angular/core';
import { ModalController } from '@ionic/angular';
import { IonicModule } from '../../ionic.module';
import { Post } from 'src/app/features/posts/models/post.model';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-confirmation-sheet',
  imports: [IonicModule, FormsModule],
  templateUrl: './confirmation-sheet.component.html',
  styleUrl: './confirmation-sheet.component.scss',
})
export class ConfirmationSheetComponent {
  private modalCtrl = inject(ModalController);

  @Input() icon = 'information-circle-outline';
  @Input() title = '';
  @Input() description = '';
  @Input() confirmText = 'Megerősítés';
  @Input() cancelText = 'Mégse';
  @Input() post: Post | null = null;
  @Input() textAreaPlaceholder = '';
  textAreaValue = '';

  cancel() {
    return this.modalCtrl.dismiss(null, 'cancel');
  }

  confirm() {
    return this.modalCtrl.dismiss(
      { textAreaValue: this.textAreaValue },
      'confirm',
    );
  }
}

import { Component, inject, Input } from '@angular/core';
import { ModalController } from '@ionic/angular';
import { IonicModule } from '../../ionic.module';

@Component({
  selector: 'app-confirmation-sheet',
  imports: [IonicModule],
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

  cancel() {
    return this.modalCtrl.dismiss(null, 'cancel');
  }

  confirm() {
    return this.modalCtrl.dismiss(null, 'confirm');
  }
}

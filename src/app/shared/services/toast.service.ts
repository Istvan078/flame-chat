import { Injectable, inject } from '@angular/core';
import { ToastController } from '@ionic/angular';

type ToastType = 'success' | 'error' | 'info';

@Injectable({
  providedIn: 'root',
})
export class ToastService {
  private toastCtrl = inject(ToastController);

  async show(message: string, type: ToastType = 'success') {
    const icons = {
      success: 'checkmark-circle',
      error: 'alert-circle',
      info: 'information-circle',
    };

    const toast = await this.toastCtrl.create({
      message,
      duration: 3000,
      position: 'bottom',
      positionAnchor: 'main-tab-bar',
      cssClass: `app-toast toast--${type}`,
      icon: icons[type],
      buttons: [
        {
          icon: 'close-outline',
          role: 'cancel',
          htmlAttributes: {
            'aria-label': 'Bezárás',
          },
        },
      ],
    });

    await toast.present();
  }
}

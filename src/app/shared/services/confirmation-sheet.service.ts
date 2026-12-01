import { inject, Injectable } from '@angular/core';
import { ModalController } from '@ionic/angular';
import { ConfirmationSheetComponent } from '../components/confirmation-sheet/confirmation-sheet.component';

export interface ConfirmationSheetOptions {
  icon?: string;
  title?: string;
  description?: string;
  confirmText?: string;
  animated?: boolean;
  cancelText?: string;
  backdropDismiss?: boolean;
  cssClass?: string | string[];
  breakpoints?: number[];
  initialBreakpoint?: number;
  handle?: boolean;
  componentProps?: {
    title?: string;
    description?: string;
    icon?: string;
    confirmText?: string;
    cancelText?: string;
    textAreaPlaceholder?: string;
  };
}

const DEFAULTS: Required<Omit<ConfirmationSheetOptions, 'icon'>> = {
  title: 'Are you sure?',
  description: 'This action cannot be undone.',
  confirmText: 'Yes',
  cancelText: 'Cancel',
  backdropDismiss: true,
  animated: true,
  cssClass: 'confirmation-modal',
  breakpoints: [0, 1],
  initialBreakpoint: 1,
  handle: true,
  componentProps: {},
};

@Injectable({
  providedIn: 'root',
})
export class ConfirmationSheetService {
  private readonly modalCtrl = inject(ModalController);
  private activeModal: HTMLIonModalElement | null = null;

  async confirm(
    options: ConfirmationSheetOptions = {},
  ): Promise<{ data?: any; role?: string }> {
    const opts = { ...DEFAULTS, ...options };
    await this.dismissActive();

    const sheet = await this.modalCtrl.create({
      cssClass: opts.cssClass,
      animated: opts.animated,
      backdropDismiss: opts.backdropDismiss,
      component: ConfirmationSheetComponent,
      breakpoints: opts.breakpoints,
      initialBreakpoint: opts.initialBreakpoint,
      handle: opts.handle,
      componentProps: opts.componentProps,
    });

    this.activeModal = sheet;
    await sheet.present();

    const res = await sheet.onDidDismiss();

    if (this.activeModal === sheet) this.activeModal = null;

    return res;
  }

  /** Bezárja az esetleg nyitva lévő sheetet (pl. navigáláskor). */
  async dismissActive(): Promise<void> {
    if (this.activeModal) {
      const sheet = this.activeModal;
      this.activeModal = null;
      await sheet.dismiss(undefined, 'cancel');
    }
  }
}

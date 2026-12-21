import { inject, Injectable } from '@angular/core';
import { ModalController } from '@ionic/angular';
import { ConfirmationSheetComponent } from '../components/confirmation-sheet/confirmation-sheet.component';
import { ComponentType } from '@angular/cdk/overlay';

export interface SheetOptions {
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
  component?: ComponentType<any>;
  componentProps?:
    | Record<string, unknown>
    | {
        title?: string;
        description?: string;
        icon?: string;
        confirmText?: string;
        cancelText?: string;
        textAreaPlaceholder?: string;
      };
}

const DEFAULTS: Required<Omit<SheetOptions, 'icon'>> = {
  title: 'Are you sure?',
  description: 'This action cannot be undone.',
  confirmText: 'Yes',
  cancelText: 'Cancel',
  backdropDismiss: true,
  animated: true,
  cssClass: 'confirmation-modal',
  breakpoints: [0, 1],
  initialBreakpoint: 1,
  component: ConfirmationSheetComponent,
  handle: true,
  componentProps: {},
};

@Injectable({
  providedIn: 'root',
})
export class BottomSheetService {
  private readonly modalCtrl = inject(ModalController);
  private activeModal: HTMLIonModalElement | null = null;

  async open<T = unknown>(
    options: SheetOptions,
  ): Promise<{ data?: T; role?: string }> {
    const opts = {
      ...DEFAULTS,
      cssClass: 'bottom-sheet',
      ...options,
    };

    await this.dismissActive();

    const sheet = await this.modalCtrl.create({
      component: opts.component,
      componentProps: opts.componentProps,
      cssClass: opts.cssClass,
      animated: opts.animated,
      backdropDismiss: opts.backdropDismiss,
      breakpoints: opts.breakpoints,
      initialBreakpoint: opts.initialBreakpoint,
      handle: opts.handle,
    });

    this.activeModal = sheet;

    try {
      await sheet.present();

      return await sheet.onDidDismiss();
    } finally {
      if (this.activeModal === sheet) this.activeModal = null;
    }
  }

  async confirm(
    options: SheetOptions = {},
  ): Promise<{ data?: any; role?: string }> {
    const opts = { ...DEFAULTS, ...options };
    await this.dismissActive();

    const sheet = await this.modalCtrl.create({
      cssClass: opts.cssClass,
      animated: opts.animated,
      backdropDismiss: opts.backdropDismiss,
      component: opts.component,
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

  async dismissActive(): Promise<void> {
    if (this.activeModal) {
      const sheet = this.activeModal;
      this.activeModal = null;
      await sheet.dismiss(undefined, 'cancel');
    }
  }
}

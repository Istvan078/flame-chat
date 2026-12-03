import { PeopleService } from 'src/app/features/people/people.service';
import { Component, inject, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { UserClass } from 'src/app/features/people/user.model';
import { PeopleStateService } from 'src/app/features/people/people-state.service';
import { MainMenuModalComponent } from '../main-menu-modal/main-menu-modal.component';
import { AuthService } from 'src/app/core/session/auth.service';
import { ModalController } from '@ionic/angular';
import { ConfirmationSheetComponent } from 'src/app/shared/components/confirmation-sheet/confirmation-sheet.component';
import { ToastService } from 'src/app/shared/services/toast.service';
import { ProfilesService } from 'src/app/features/people/profiles.service';

@Component({
  selector: 'app-main-menu',
  templateUrl: './main-menu.component.html',
  styleUrl: './main-menu.component.scss',
  standalone: false,
})
export class MainMenuComponent implements OnInit {
  private readonly profiles = inject(ProfilesService);
  userProfile = new UserClass();
  lang = '';
  constructor(
    private utilService: PeopleStateService,
    private baseService: PeopleService,
    private translateService: TranslateService,
    private matDialog: MatDialog,
    private authService: AuthService,
    private modalCtrl: ModalController,
    private toastService: ToastService,
  ) {}
  ngOnInit(): void {
    this.getUserProfile().subscribe(usr => {
      this.userProfile = usr;
    });
  }

  ionViewWillEnter() {
    this.lang = localStorage.getItem('lang') || 'hu';
  }
  getUserProfile(): Observable<UserClass> {
    return new Observable(subscriber => {
      const int = setInterval(() => {
        if (this.utilService.userProfile?.key) {
          subscriber.next(this.utilService.userProfile);
          clearInterval(int);
        }
      }, 200);
    });
  }

  async openVisibilityModal(): Promise<boolean> {
    const modal = await this.modalCtrl.create({
      component: ConfirmationSheetComponent,
      cssClass: 'confirmation-modal',
      breakpoints: [0, 1],
      initialBreakpoint: 1,
      handle: true,
      backdropDismiss: true,
      componentProps: {
        icon: 'eye-off-outline',
        title: this.translateService.instant('menu.visibilityDialog.title'),
        description: this.translateService.instant(
          'menu.visibilityDialog.description',
        ),
        confirmText: this.translateService.instant(
          'menu.visibilityDialog.confirm',
        ),
        cancelText: this.translateService.instant(
          'menu.visibilityDialog.cancel',
        ),
      },
    });
    await modal.present();
    const { role } = await modal.onDidDismiss();
    return role === 'confirm';
  }

  async changeVisibility(eventDetail: any, toggle: any) {
    try {
      if (this.userProfile.visibility) {
        const isConfirmed = await this.openVisibilityModal();
        if (!isConfirmed) {
          toggle.checked = this.userProfile.visibility;
          return;
        }
      }
      this.userProfile.visibility = !this.userProfile.visibility;
      await this.baseService.updateUserData(
        { visibility: this.userProfile.visibility },
        this.userProfile.key,
      );
      this.profiles.saveProfile(this.userProfile.uid, {
        visibility: this.userProfile.visibility,
      });
      await this.toastService.show(
        this.translateService.instant('menu.visibilityUpdated'),
        'success',
      );
    } catch (err) {
      await this.toastService.show(
        this.translateService.instant('menu.visibilityUpdateFailed'),
        'error',
      );
    }
  }

  showBlockedPeople() {
    if (this.userProfile?.blockedPeople) {
      const dialogRef = this.matDialog.open(MainMenuModalComponent, {});
      dialogRef.componentInstance.blockedPeople =
        this.userProfile.blockedPeople;
    }
  }
  signOut() {
    this.authService.signOut();
  }
}

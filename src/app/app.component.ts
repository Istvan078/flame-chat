import { MessagesService } from 'src/app/features/messaging/messages.service';
import { PeopleService } from 'src/app/features/people/people.service';
import {
  Component,
  DestroyRef,
  inject,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { Subscription } from 'rxjs';
import { SwUpdate } from '@angular/service-worker';
import { MatDialog } from '@angular/material/dialog';
import { PeopleStateService } from './features/people/people-state.service';
import { TranslateService } from '@ngx-translate/core';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
  standalone: false,
})
export class AppComponent implements OnInit, OnDestroy {
  private peopleService = inject(PeopleService);

  title = 'Flame Chat';
  routerOutletOff: boolean = false;
  isShowMessages: boolean = false;
  routerOutletOffSub!: Subscription;
  chosenMsgThemeSub: Subscription = Subscription.EMPTY;
  isShowMsgsSubscription: Subscription = Subscription.EMPTY;
  chosenMsgTheme: any;
  user: any;
  private matDialog = inject(MatDialog);
  private onDestroyRef = inject(DestroyRef);
  private base = inject(MessagesService);
  private utilService = inject(PeopleStateService);

  constructor(
    private swUpdate: SwUpdate,
    private translateService: TranslateService,
  ) {}
  ngOnInit(): void {
    const int = setInterval(() => {
      if (this.utilService.userProfile?.uid) {
        this.user = this.utilService.userProfile;
        clearInterval(int);
      }
    }, 200);
    const lang = localStorage.getItem('lang') || 'hu';
    this.translateService.use(lang);

    const interval = setInterval(this.checkForVersionUpdate, 30000);
    this.routerOutletOffSub = this.base.logicalSubject.subscribe(
      logic => (this.routerOutletOff = logic),
    );
    this.onDestroyRef.onDestroy(() => {
      clearInterval(interval);
      this.chosenMsgThemeSub.unsubscribe();
    });
    this.chosenMsgThemeSub = this.base.chosenMsgThemeSubject.subscribe(
      (chmsgth: any) => {
        this.chosenMsgTheme = chmsgth;
      },
    );
    this.isShowMsgsSubscription = this.base.isShowMessagesSubject.subscribe(
      (isShowMessages: boolean) => {
        this.isShowMessages = isShowMessages;
      },
    );
  }

  checkForVersionUpdate = () => {
    if (this.swUpdate.isEnabled) {
      this.swUpdate.checkForUpdate().then(isUpd => isUpd);
      const swUpdateSub = this.swUpdate.versionUpdates.subscribe(async val => {
        if (val.type === 'NO_NEW_VERSION_DETECTED') swUpdateSub.unsubscribe();
        if (val.type === 'VERSION_READY') {
          swUpdateSub.unsubscribe();
          // const matDialogRef = this.matDialog.open(MatModalComponent, {
          //   enterAnimationDuration: 2000,
          // });
          // matDialogRef.componentInstance.isUpdateForApp = true;
          // matDialogRef.afterClosed().subscribe(res => {
          //   window.location.reload();
          // });
          const profsSub = this.peopleService
            .getUserProfiles()
            .subscribe(async uProfs => {
              const uProf = uProfs.find(
                (uP: any) =>
                  uP.uid === this.utilService.forUserSubject.userProfile.uid,
              );
              uProf.appVersion = '1.1.6';
              console.log(``);
              await this.peopleService.updateUserData(uProf, uProf.key);
              profsSub.unsubscribe();
            });
          setTimeout(async () => {
            await this.swUpdate.activateUpdate();
            window.location.reload();
          }, 2000);
        }
      });
    }
  };

  ngOnDestroy(): void {
    if (this.routerOutletOffSub) this.routerOutletOffSub.unsubscribe();
    if (this.isShowMsgsSubscription) this.isShowMsgsSubscription.unsubscribe();
  }
}

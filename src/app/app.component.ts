import { MessagesService } from 'src/app/features/messaging/messages.service';
import { PeopleService } from 'src/app/features/people/people.service';
import {
  Component,
  DestroyRef,
  inject,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { filter, Subscription } from 'rxjs';
import { NavigationEnd, NavigationError, Router } from '@angular/router';
import { SwUpdate } from '@angular/service-worker';
import { MatDialog } from '@angular/material/dialog';
import { PeopleStateService } from './features/people/people-state.service';
import { TranslateService } from '@ngx-translate/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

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
  private router = inject(Router);

  constructor(
    private swUpdate: SwUpdate,
    private translateService: TranslateService,
  ) {}
  ngOnInit(): void {
    this.reloadOnChunkLoadError();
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

  private reloadOnChunkLoadError() {
    this.router.events
      .pipe(
        filter(
          (e): e is NavigationError | NavigationEnd =>
            e instanceof NavigationError || e instanceof NavigationEnd,
        ),
        takeUntilDestroyed(this.onDestroyRef),
      )
      .subscribe(e => {
        if (e instanceof NavigationEnd) {
          sessionStorage.removeItem('chunkReloadUrl');
          return;
        }
        const message = String(e.error?.message ?? e.error);
        if (
          !/dynamically imported module|Importing a module script failed/i.test(
            message,
          )
        )
          return;
        if (sessionStorage.getItem('chunkReloadUrl') === e.url) return;
        sessionStorage.setItem('chunkReloadUrl', e.url);
        location.assign(e.url);
      });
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
              await this.peopleService.updateUserData(
                { appVersion: '1.1.6' },
                uProf.key,
              );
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

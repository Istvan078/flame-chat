import { NgModule, isDevMode } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { AppRoutingModule } from './app-routing.module';
import {
  provideHttpClient,
  withInterceptors,
  withInterceptorsFromDi,
} from '@angular/common/http';
import { authTokenInterceptor } from './core/http/auth-token.interceptor';

import {
  NgbModalModule,
  NgbTooltipConfig,
  NgbTooltipModule,
} from '@ng-bootstrap/ng-bootstrap';

import { AppComponent } from './app.component';
import { ClassPipe } from './shared/pipes/class.pipe';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { UsersComponent } from './features/admin/users/users.component';
import { LoadingSpinnerComponent } from './shared/loading-spinner.component';

import { FirebaseModule } from './core/firebase/firebase.module';
import { SharedModule } from './shared/shared.module';
import { NotificationsComponent } from './features/notifications/notifications/notifications.component';
import { VisitedMeComponent } from './features/notifications/visited-me/visited-me.component';
import { FilesModalComponent } from './shared/ui/files-modal/files-modal.component';
import { ServiceWorkerModule } from '@angular/service-worker';
import { MatModalComponent } from './shared/ui/mat-modal/mat-modal.component';
import { LocationComponent } from './features/admin/location/location.component';
import { TranslateModule } from '@ngx-translate/core';
import { provideTranslateHttpLoader } from '@ngx-translate/http-loader';
import { MainMenuComponent } from './shell/main-menu/main-menu.component';
import { IonApp, IonRouterOutlet, provideIonicAngular } from '@ionic/angular';
import { IonicModule } from './shared/ionic.module';
import { DividerComponent } from 'src/app/shared/components/divider/divider.component';

@NgModule({
  declarations: [
    AppComponent,
    ClassPipe,
    UsersComponent,
    LocationComponent,
    LoadingSpinnerComponent,
    NotificationsComponent,
    VisitedMeComponent,
    FilesModalComponent,
    MatModalComponent,
    MainMenuComponent,
  ],
  bootstrap: [AppComponent], // melyik komponenssel inditsa az appot
  imports: [
    IonApp,
    IonRouterOutlet,
    BrowserModule,
    TranslateModule.forRoot({
      fallbackLang: 'hu',
      loader: provideTranslateHttpLoader({
        prefix: 'assets/i18n/',
        suffix: '.json',
      }),
    }),
    AppRoutingModule,
    BrowserAnimationsModule,
    FirebaseModule,
    SharedModule,
    IonicModule,
    NgbTooltipModule,
    NgbModalModule,
    ServiceWorkerModule.register('ngsw-worker.js', {
      enabled: !isDevMode(),
      // Register the ServiceWorker as soon as the application is stable
      // or after 30 seconds (whichever comes first).
      registrationStrategy: 'registerWhenStable:10000',
    }),
    DividerComponent,
  ],
  providers: [
    NgbTooltipConfig,
    provideHttpClient(
      withInterceptorsFromDi(),
      withInterceptors([authTokenInterceptor]),
    ),
    provideIonicAngular(),
  ],
})
export class AppModule {}
